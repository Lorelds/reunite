import { NextResponse } from "next/server";
import { z } from "zod";
import { serverEnv } from "@/config/env";
import { midtransOutcome, verifyMidtransSignature, type MidtransNotification } from "@/lib/midtrans";
import { applyNotification, verifySignature } from "@/lib/payments";
import { supabaseService } from "@/lib/supabase/server";

const SIMULATED = z.object({ paymentId: z.string().uuid(), status: z.enum(["paid", "failed"]) });

const MIDTRANS = z.object({
  order_id: z.string().uuid(),
  status_code: z.string(),
  gross_amount: z.string(),
  signature_key: z.string(),
  transaction_status: z.string(),
  fraud_status: z.string().optional(),
});

// Receives payment notifications. Only signed notifications change state: the
// simulator signs with an HMAC header, Midtrans with signature_key in the body.
export async function POST(request: Request) {
  const raw = await request.text();
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  if (request.headers.has("x-signature")) {
    if (!verifySignature(raw, request.headers.get("x-signature"))) {
      return NextResponse.json({ error: "invalid signature" }, { status: 401 });
    }
    const parsed = SIMULATED.safeParse(json);
    if (!parsed.success) return NextResponse.json({ error: "invalid body" }, { status: 400 });
    const payment = await applyNotification(parsed.data);
    return NextResponse.json({ ok: true, applied: Boolean(payment) });
  }

  const n = MIDTRANS.safeParse(json);
  const env = serverEnv();
  const key = env.MIDTRANS_SIGNATURE_KEY ?? env.MIDTRANS_SERVER_KEY;
  if (!n.success || !key) return NextResponse.json({ error: "invalid body" }, { status: 400 });
  if (!verifyMidtransSignature(n.data as MidtransNotification, key)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }
  const outcome = midtransOutcome(n.data);
  // Midtrans also notifies "pending" and refunds; acknowledge them so it stops retrying.
  if (!outcome) return NextResponse.json({ ok: true, applied: false });

  const { data: payment } = await supabaseService().from("payments").select("total_idr").eq("id", n.data.order_id).maybeSingle();
  if (!payment) return NextResponse.json({ error: "unknown order" }, { status: 404 });
  if (Math.round(Number(n.data.gross_amount)) !== payment.total_idr) {
    return NextResponse.json({ error: "amount mismatch" }, { status: 400 });
  }
  const applied = await applyNotification({ paymentId: n.data.order_id, status: outcome });
  return NextResponse.json({ ok: true, applied: Boolean(applied) });
}
