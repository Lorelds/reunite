"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BANKS } from "@/config/banks";
import { currentUser, supabaseService } from "@/lib/supabase/server";

const DETAILS = z.object({
  bank_name: z.enum(BANKS, { message: "Pilih bank atau dompet digital." }),
  account_number: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => /^\d{6,20}$/.test(v), "Nomor rekening hanya angka, 6–20 digit."),
  account_name: z.string().trim().min(3, "Nama pemilik rekening wajib diisi.").max(80),
});

export type ClaimState = { ok?: boolean; error?: string } | null;

export async function submitClaim(claimId: string, _prev: ClaimState, form: FormData): Promise<ClaimState> {
  if (!z.string().uuid().safeParse(claimId).success) return { error: "Klaim tidak ditemukan." };
  if (form.get("confirm") !== "on") return { error: "Centang pernyataan terlebih dahulu." };
  const parsed = DETAILS.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const user = await currentUser();
  if (!user) return { error: "Silakan masuk kembali." };

  const { data, error } = await supabaseService()
    .from("reward_claims")
    .update({ ...parsed.data, status: "submitted", submitted_at: new Date().toISOString() })
    .eq("id", claimId)
    .eq("finder_id", user.id)
    .eq("status", "awaiting_details")
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "Klaim gagal dikirim. Muat ulang halaman dan coba lagi." };
  revalidatePath("/klaim-imbalan");
  return { ok: true };
}
