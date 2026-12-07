"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdminEmail } from "@/config/env";
import { block } from "@/lib/blocklist";
import { takeDownAsHoax } from "@/lib/case-closing";
import { refundReport } from "@/lib/payments";
import { normalizePhone } from "@/lib/phone";
import { currentUser, supabaseService } from "@/lib/supabase/server";

async function requireAdmin() {
  const user = await currentUser();
  if (!user || !isAdminEmail(user.email)) throw new Error("forbidden");
  return user;
}

export async function publishReport(reportId: string) {
  await requireAdmin();
  if (!z.string().uuid().safeParse(reportId).success) return;
  await supabaseService()
    .from("reports")
    .update({ status: "published", published_at: new Date().toISOString(), reject_reason: null })
    .eq("id", reportId)
    .eq("status", "pending_review");
  revalidatePath("/admin");
}

export async function rejectReport(reportId: string, form: FormData) {
  await requireAdmin();
  const reason = z.string().trim().min(5).max(300).safeParse(form.get("reason"));
  if (!z.string().uuid().safeParse(reportId).success || !reason.success) return;
  const db = supabaseService();
  const { data: pending } = await db.from("reports").select("id").eq("id", reportId).eq("status", "pending_review").maybeSingle();
  if (!pending) return;
  // Nothing was delivered, so the posting fee, bounty and commission all go back (R-22).
  // Refund first: if it fails the report stays in the queue and the admin can retry.
  await refundReport(reportId, "full", `Laporan ditolak: ${reason.data}`);
  await db.from("reports").update({ status: "rejected", reject_reason: reason.data }).eq("id", reportId).eq("status", "pending_review");
  revalidatePath("/admin");
}

// The transfer itself happens in the bank or gateway dashboard; this records it and
// releases the held bounty as paid out.
export async function markClaimPaid(claimId: string) {
  await requireAdmin();
  if (!z.string().uuid().safeParse(claimId).success) return;
  const db = supabaseService();
  const { data: claim } = await db
    .from("reward_claims")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", claimId)
    .eq("status", "submitted")
    .select("report_id")
    .maybeSingle();
  if (claim) await db.from("bounties").update({ status: "paid_out" }).eq("report_id", claim.report_id).eq("status", "active");
  revalidatePath("/admin/pencairan");
}

// R-21: the flags were wrong; the report stays up.
export async function dismissHoaxFlags(reportId: string) {
  await requireAdmin();
  if (!z.string().uuid().safeParse(reportId).success) return;
  await supabaseService()
    .from("hoax_flags")
    .update({ resolved_at: new Date().toISOString(), resolution: "dismissed" })
    .eq("report_id", reportId)
    .is("resolved_at", null);
  revalidatePath("/admin/anti-hoax");
}

// R-21: the report is fake. It comes down, the bounty and commission go back (the
// posting fee paid for the review), and the reporter can be blocked by account and phone.
export async function takeDownHoax(reportId: string, form: FormData) {
  const admin = await requireAdmin();
  if (!z.string().uuid().safeParse(reportId).success) return;
  const note = z.string().trim().max(300).catch("").parse(form.get("note"));
  const db = supabaseService();
  const { data: report } = await db
    .from("reports")
    .select("id, case_code, status, reporter_id, reporter_name, contact_phone, photo_url, photo_private_path")
    .eq("id", reportId)
    .maybeSingle();
  if (!report || ["rejected", "resolved", "archived"].includes(report.status)) return;

  const reason = `Hoaks${note ? `: ${note}` : ""}`;
  await refundReport(report.id, "bounty_and_commission", `Diturunkan sebagai hoaks (#${report.case_code})`);
  await takeDownAsHoax(report, reason);
  await db.from("hoax_flags").update({ resolved_at: new Date().toISOString(), resolution: "taken_down" }).eq("report_id", report.id).is("resolved_at", null);
  if (form.get("block") === "on") {
    const entries: { kind: "user" | "phone"; value: string; label: string }[] = [{ kind: "phone", value: report.contact_phone, label: report.reporter_name }];
    if (report.reporter_id) entries.push({ kind: "user", value: report.reporter_id, label: report.reporter_name });
    await block(entries, `Laporan hoaks #${report.case_code}`, admin.id);
  }
  revalidatePath("/admin/anti-hoax");
  revalidatePath("/");
}

export async function addPhoneBlock(form: FormData) {
  const admin = await requireAdmin();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const reason = z.string().trim().min(5).max(200).safeParse(form.get("reason"));
  if (!/^628\d{7,12}$/.test(phone) || !reason.success) return;
  await block([{ kind: "phone", value: phone }], reason.data, admin.id);
  revalidatePath("/admin/anti-hoax");
}

export async function unblock(entryId: string) {
  await requireAdmin();
  if (!z.string().uuid().safeParse(entryId).success) return;
  await supabaseService().from("blocklist").delete().eq("id", entryId);
  revalidatePath("/admin/anti-hoax");
}
