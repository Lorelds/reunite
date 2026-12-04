"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { closeReport } from "@/lib/case-closing";
import { getOwnReport } from "@/lib/own-report";
import { refundReport } from "@/lib/payments";
import { supabaseService } from "@/lib/supabase/server";

export type CloseState = { error?: string } | null;

const OPEN = ["awaiting_payment", "pending_review", "published", "rejected"];

// The person is home safe: the case leaves the public directory for good. If a bounty
// is held, the family either names the finder (who then claims it) or releases it back.
export async function resolveCase(reportId: string, _prev: CloseState, form: FormData): Promise<CloseState> {
  const own = await getOwnReport(reportId);
  if (!own) return { error: "Laporan tidak ditemukan." };
  if (own.report.status !== "published") return { error: "Hanya kasus yang sedang dipublikasikan yang bisa ditandai selesai." };
  if (form.get("confirm") !== "on") return { error: "Centang konfirmasi terlebih dahulu." };

  const db = supabaseService();
  const { data: bounty } = await db.from("bounties").select("amount_idr").eq("report_id", own.report.id).eq("status", "active").maybeSingle();
  const choice = form.get("finder");
  let finder: { sighting_id: string; finder_id: string } | null = null;
  if (bounty) {
    if (choice !== "none") {
      if (!z.string().uuid().safeParse(choice).success) return { error: "Pilih penemu, atau pilih bahwa tidak ada penemu dari REUNITE." };
      const { data: s } = await db
        .from("sightings")
        .select("id, sender_id")
        .eq("id", choice as string)
        .eq("report_id", own.report.id)
        .not("sender_id", "is", null)
        .maybeSingle();
      if (!s) return { error: "Penemu yang dipilih tidak valid." };
      if (s.sender_id === own.user.id) return { error: "Tanda kasih tidak bisa diberikan kepada pelapor sendiri." };
      finder = { sighting_id: s.id, finder_id: s.sender_id };
    }
  }

  try {
    if (bounty && finder) {
      // The bounty stays held until an admin pays the claim out.
      // Upsert: if closing failed halfway last time, the claim is already there.
      const { error } = await db
        .from("reward_claims")
        .upsert({ report_id: own.report.id, amount_idr: bounty.amount_idr, ...finder }, { onConflict: "report_id" });
      if (error) throw error;
    } else {
      // A claim left by a failed earlier attempt must not outlive the refund.
      await db.from("reward_claims").delete().eq("report_id", own.report.id).eq("status", "awaiting_details");
      await refundReport(own.report.id, "bounty_only", "Kasus selesai tanpa penemu yang diberi imbalan");
    }
    await closeReport(own.report, "resolved");
  } catch (e) {
    console.error("resolveCase failed", e);
    return { error: "Kasus gagal ditutup. Coba lagi." };
  }
  revalidatePath("/laporan-saya");
  redirect(`/laporan-saya?tutup=${finder ? "imbalan" : "selesai"}`);
}

// The reporter withdraws the report without a reunion (filed by mistake, no longer needed).
export async function withdrawReport(reportId: string, _prev: CloseState, form: FormData): Promise<CloseState> {
  const own = await getOwnReport(reportId);
  if (!own) return { error: "Laporan tidak ditemukan." };
  if (!OPEN.includes(own.report.status)) return { error: "Laporan ini sudah ditutup." };
  if (form.get("confirm") !== "on") return { error: "Centang konfirmasi terlebih dahulu." };
  try {
    await refundReport(own.report.id, "bounty_only", "Laporan ditarik oleh pelapor");
    await closeReport(own.report, "archived");
  } catch (e) {
    console.error("withdrawReport failed", e);
    return { error: "Laporan gagal diarsipkan. Coba lagi." };
  }
  revalidatePath("/laporan-saya");
  redirect("/laporan-saya?tutup=arsip");
}
