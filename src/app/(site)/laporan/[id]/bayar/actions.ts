"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { PRICING } from "@/config/pricing";
import { getOwnReport } from "@/lib/own-report";
import { createPayment, expirePendingPayments } from "@/lib/payments";
import { supabaseService } from "@/lib/supabase/server";

const INPUT = z.object({
  reportId: z.string().uuid(),
  bounty: z.coerce.number().int().refine((v) => v >= PRICING.BOUNTY_MIN_IDR && v <= PRICING.BOUNTY_MAX_IDR, "Pilih nominal tanda kasih yang valid."),
  method: z.enum(["va", "qris"]),
});

export async function startPayment(_prev: string | null, form: FormData): Promise<string | null> {
  const parsed = INPUT.safeParse({ reportId: form.get("reportId"), bounty: form.get("bounty") || 0, method: form.get("method") });
  if (!parsed.success) return parsed.error.issues[0].message;
  const own = await getOwnReport(parsed.data.reportId);
  if (!own) return "Laporan tidak ditemukan.";

  if (own.report.kind !== "missing" || ["rejected", "resolved", "archived"].includes(own.report.status)) return "Laporan ini tidak bisa menerima pembayaran.";

  const { data: existing } = await supabaseService().from("bounties").select("status").eq("report_id", own.report.id).maybeSingle();
  if (existing?.status === "active") return "Laporan ini sudah memiliki tanda kasih aktif.";

  let checkoutUrl: string;
  try {
    ({ checkoutUrl } = await createPayment({
      reportId: own.report.id,
      payerId: own.user.id,
      bountyIdr: parsed.data.bounty,
    }));
  } catch (e) {
    console.error("createPayment failed", e);
    return "Gateway pembayaran sedang tidak bisa dihubungi. Coba lagi beberapa menit lagi.";
  }
  // Midtrans Snap lets the payer pick the method on its own page.
  redirect(checkoutUrl.startsWith("/") ? `${checkoutUrl}?metode=${parsed.data.method}` : checkoutUrl);
}

// The reporter changes their mind about the gift: the report goes to moderation without it.
export async function skipGift(reportId: string) {
  const own = await getOwnReport(reportId);
  if (!own || own.report.status !== "awaiting_payment") redirect("/laporan-saya");
  const db = supabaseService();
  await expirePendingPayments(own.report.id);
  await db.from("bounties").delete().eq("report_id", own.report.id).eq("status", "pending");
  await db.from("reports").update({ status: "pending_review" }).eq("id", own.report.id).eq("status", "awaiting_payment");
  redirect("/laporan-saya?terkirim=1");
}
