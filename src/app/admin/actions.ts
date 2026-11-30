"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdminEmail } from "@/config/env";
import { refundReport } from "@/lib/payments";
import { currentUser, supabaseService } from "@/lib/supabase/server";

async function requireAdmin() {
  const user = await currentUser();
  if (!isAdminEmail(user?.email)) throw new Error("forbidden");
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
