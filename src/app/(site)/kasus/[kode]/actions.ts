"use server";

import { z } from "zod";
import { PRIVATE_PHOTO_BUCKET } from "@/lib/case-closing";
import { flagAlreadyWaiting } from "@/lib/rate-limit";
import { currentUser, supabaseService } from "@/lib/supabase/server";

const HOAX = z.object({
  reportId: z.string().uuid(),
  reason: z.string().trim().min(10, "Jelaskan alasannya minimal 10 karakter.").max(500),
});

export type HoaxState = { ok: boolean; message: string } | null;

export async function flagHoax(_prev: HoaxState, form: FormData): Promise<HoaxState> {
  const parsed = HOAX.safeParse({ reportId: form.get("reportId"), reason: form.get("reason") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const db = supabaseService();
  const { data: report } = await db.from("reports").select("id").eq("id", parsed.data.reportId).eq("status", "published").maybeSingle();
  if (!report) return { ok: false, message: "Kasus tidak ditemukan." };
  const user = await currentUser();
  // Same answer either way, so a spammer learns nothing from it.
  const thanks = { ok: true, message: "Terima kasih. Moderator akan meninjau laporan ini." };
  if (await flagAlreadyWaiting(parsed.data.reportId, user?.id ?? null)) return thanks;
  const { error } = await db
    .from("hoax_flags")
    .insert({ report_id: parsed.data.reportId, reason: parsed.data.reason, flagged_by: user?.id ?? null });
  if (error) return { ok: false, message: "Laporan gagal dikirim. Coba lagi." };
  return thanks;
}

// R-24: the original of a blurred found-person photo, for a visitor who asks to see it.
// The link expires after five minutes, so the clear photo never sits at a public URL.
export async function revealPhoto(reportId: string): Promise<string | null> {
  if (!z.string().uuid().safeParse(reportId).success) return null;
  const db = supabaseService();
  const { data } = await db
    .from("reports")
    .select("photo_private_path")
    .eq("id", reportId)
    .eq("status", "published")
    .eq("face_blur", true)
    .maybeSingle();
  if (!data?.photo_private_path) return null;
  const { data: signed } = await db.storage.from(PRIVATE_PHOTO_BUCKET).createSignedUrl(data.photo_private_path, 300);
  return signed?.signedUrl ?? null;
}
