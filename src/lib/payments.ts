import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/config/env";
import { computeFees, refundAmount, type RefundPolicy } from "@/lib/fees";
import { basicAuth, midtransBase, snapItems } from "@/lib/midtrans";
import { supabaseService } from "@/lib/supabase/server";

// Payment providers. SIMULATOR mimics a gateway: it hosts its own checkout page and
// posts an HMAC-signed notification to /api/payments/webhook. MIDTRANS creates a Snap
// transaction (the payment id is the order_id) and Midtrans posts its own signed
// notification to the same webhook.

export type Notification = { paymentId: string; status: "paid" | "failed" };

export function signNotification(body: string) {
  return createHmac("sha256", serverEnv().PAYMENT_WEBHOOK_SECRET).update(body).digest("hex");
}

export function verifySignature(body: string, signature: string | null) {
  if (!signature) return false;
  const expected = Buffer.from(signNotification(body));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export async function expirePendingPayments(reportId: string) {
  const { error } = await supabaseService().from("payments").update({ status: "expired" }).eq("report_id", reportId).eq("status", "pending");
  if (error) throw error;
}

// A payment exists only for a gift of thanks (tanda kasih); filing a report is free.
export async function createPayment(opts: { reportId: string; payerId: string; bountyIdr: number }) {
  if (opts.bountyIdr <= 0) throw new RangeError("A payment needs a gift of thanks above zero");
  const fees = computeFees({ bountyIdr: opts.bountyIdr });
  const db = supabaseService();
  // Only the newest checkout may buy the gift.
  await expirePendingPayments(opts.reportId);
  const { data, error } = await db
    .from("payments")
    .insert({
      report_id: opts.reportId,
      payer_id: opts.payerId,
      kind: "bounty",
      bounty_idr: fees.bountyIdr,
      commission_idr: fees.commissionIdr,
      post_fee_idr: 0,
      total_idr: fees.totalIdr,
      provider: serverEnv().PAYMENT_PROVIDER,
    })
    .select("id")
    .single();
  if (error) throw error;

  const { error: bErr } = await db
    .from("bounties")
    .upsert({ report_id: opts.reportId, amount_idr: opts.bountyIdr, status: "pending", payment_id: data.id });
  if (bErr) throw bErr;
  const env = serverEnv();
  if (env.PAYMENT_PROVIDER === "MIDTRANS") {
    let snap: Awaited<ReturnType<typeof createSnapTransaction>>;
    try {
      snap = await createSnapTransaction(data.id, fees.totalIdr, {
        bounty_idr: fees.bountyIdr,
        commission_idr: fees.commissionIdr,
        post_fee_idr: 0,
      });
    } catch (e) {
      // No checkout exists, so this payment can never complete.
      await db.from("payments").update({ status: "failed" }).eq("id", data.id);
      throw e;
    }
    await db.from("payments").update({ provider_ref: snap.token }).eq("id", data.id);
    return { paymentId: data.id as string, checkoutUrl: snap.redirect_url };
  }
  return { paymentId: data.id as string, checkoutUrl: `/bayar/${data.id}` };
}

async function createSnapTransaction(orderId: string, grossIdr: number, lines: Parameters<typeof snapItems>[0]) {
  const env = serverEnv();
  const res = await fetch(`${midtransBase(env.MIDTRANS_IS_PRODUCTION).snap}/transactions`, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json", authorization: basicAuth(env.MIDTRANS_SERVER_KEY!) },
    body: JSON.stringify({
      transaction_details: { order_id: orderId, gross_amount: grossIdr },
      item_details: snapItems(lines),
      callbacks: { finish: `${env.APP_URL}/laporan-saya` },
    }),
  });
  const body = await res.json();
  if (!res.ok || !body.redirect_url) throw new Error(`Midtrans Snap ${res.status}: ${JSON.stringify(body.error_messages ?? body)}`);
  return body as { token: string; redirect_url: string };
}

// Applied once per payment, from the signed notification only.
export async function applyNotification(n: Notification) {
  const db = supabaseService();
  // A gateway can still collect on a checkout we have since expired, so "paid" is
  // accepted from "expired" too; the money is then sent straight back below.
  const { data: payment, error } = await db
    .from("payments")
    .update({ status: n.status, paid_at: n.status === "paid" ? new Date().toISOString() : null })
    .eq("id", n.paymentId)
    .in("status", n.status === "paid" ? ["pending", "expired"] : ["pending"])
    .select("id, report_id, provider, bounty_idr, total_idr")
    .maybeSingle();
  if (error) throw error;
  if (!payment || n.status !== "paid") return payment;

  const { data: bounty, error: bErr } = await db
    .from("bounties")
    .update({ status: "active", activated_at: new Date().toISOString() })
    .eq("report_id", payment.report_id)
    .eq("payment_id", payment.id)
    .eq("status", "pending")
    .select("report_id")
    .maybeSingle();
  if (bErr) throw bErr;
  if (!bounty) {
    // Replaced, skipped or closed in the meantime: nothing was bought.
    const manual = await providerRefund(payment, payment.total_idr);
    const reason = "Pembayaran untuk tagihan yang sudah tidak berlaku";
    await db
      .from("payments")
      .update({ status: "refunded", refund_idr: payment.total_idr, refunded_at: new Date().toISOString(), refund_reason: manual ? `${reason} (${manual})` : reason })
      .eq("id", payment.id);
    return payment;
  }

  // A report filed with a gift of thanks waits for it to be paid before moderation.
  await db.from("reports").update({ status: "pending_review" }).eq("id", payment.report_id).eq("status", "awaiting_payment");
  return payment;
}

// Sends money back through the provider. The simulator settles at once; a real
// gateway call goes here and throws if the provider refuses.
// Returns a note when the refund has to be finished by hand.
async function providerRefund(payment: { id: string; provider: string }, amountIdr: number): Promise<string | null> {
  if (payment.provider === "SIMULATOR") return null;
  if (payment.provider !== "MIDTRANS") throw new Error(`No refund route for ${payment.provider}`);
  const env = serverEnv();
  if (!env.MIDTRANS_SERVER_KEY) throw new Error("MIDTRANS_SERVER_KEY is not set");
  const res = await fetch(`${midtransBase(env.MIDTRANS_IS_PRODUCTION).api}/${payment.id}/refund`, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json", authorization: basicAuth(env.MIDTRANS_SERVER_KEY) },
    body: JSON.stringify({ refund_key: `refund-${payment.id}`, amount: amountIdr, reason: "REUNITE refund" }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok && String(body.status_code ?? "").startsWith("2")) return null;
  // Bank transfer (VA) payments cannot be refunded through the API; finance pays them back by hand.
  console.error("Midtrans refund needs manual handling", payment.id, body);
  return "perlu diproses manual di dashboard Midtrans";
}

// Refunds every paid payment of a report under one policy and releases the bounty.
// Safe to call twice: payments already refunded are skipped.
export async function refundReport(reportId: string, policy: RefundPolicy, reason: string) {
  const db = supabaseService();
  const { data: paid, error } = await db
    .from("payments")
    .select("id, provider, bounty_idr, commission_idr, post_fee_idr")
    .eq("report_id", reportId)
    .eq("status", "paid");
  if (error) throw error;

  let total = 0;
  for (const p of paid ?? []) {
    const amount = refundAmount(p, policy);
    if (amount === 0) continue;
    const manual = await providerRefund(p, amount);
    const { error: uErr } = await db
      .from("payments")
      .update({ status: "refunded", refund_idr: amount, refunded_at: new Date().toISOString(), refund_reason: manual ? `${reason} (${manual})` : reason })
      .eq("id", p.id)
      .eq("status", "paid");
    if (uErr) throw uErr;
    total += amount;
  }
  // Unpaid checkouts for this report can no longer be completed.
  await expirePendingPayments(reportId);
  await db.from("bounties").update({ status: "refunded" }).eq("report_id", reportId).in("status", ["active", "pending"]);
  return total;
}
