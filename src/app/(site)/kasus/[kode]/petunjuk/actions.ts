"use server";

import { z } from "zod";
import { BLOCKED_MESSAGE, isBlocked } from "@/lib/blocklist";
import { tooManyTips } from "@/lib/rate-limit";
import { currentUser, supabaseService } from "@/lib/supabase/server";

const SIGHTING = z.object({
  reportId: z.string().uuid(),
  location: z.string().trim().min(3, "Lokasi wajib diisi.").max(200),
  seen_at: z
    .string()
    .optional()
    .transform((v) => (v ? new Date(`${v}:00+07:00`) : null))
    .refine((d) => !d || !Number.isNaN(d.getTime()), "Waktu melihat tidak valid.")
    .refine((d) => !d || d.getTime() <= Date.now() + 60_000, "Waktu melihat tidak boleh di masa depan.")
    .transform((d) => d?.toISOString() ?? null),
  message: z.string().trim().min(10, "Ceritakan minimal 10 karakter.").max(1500),
  sender_name: z.string().trim().max(80).optional().transform((v) => v || null),
  contact: z.string().trim().max(80).optional().transform((v) => v || null),
});

export type SightingState = { ok: boolean; message: string } | null;

export async function sendSighting(_prev: SightingState, form: FormData): Promise<SightingState> {
  const parsed = SIGHTING.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const db = supabaseService();
  const { data: report } = await db.from("reports").select("id").eq("id", parsed.data.reportId).eq("status", "published").maybeSingle();
  if (!report) return { ok: false, message: "Kasus tidak ditemukan." };
  const user = await currentUser();
  // A blocked number stays blocked when it is offered as the contact without signing in.
  const contact = parsed.data.contact;
  const phone = contact && /^\+?[\d\s-]{9,18}$/.test(contact) ? contact : null;
  if (await isBlocked({ userId: user?.id, phone })) return { ok: false, message: BLOCKED_MESSAGE };
  const { reportId, ...rest } = parsed.data;
  if (await tooManyTips(reportId, user?.id ?? null)) return { ok: false, message: "Terlalu banyak petunjuk dalam satu jam. Coba lagi nanti." };
  const { error } = await db.from("sightings").insert({ ...rest, report_id: reportId, sender_id: user?.id ?? null });
  if (error) return { ok: false, message: "Petunjuk gagal dikirim. Coba lagi." };
  return { ok: true, message: "Terima kasih. Petunjuk Anda sudah diteruskan ke pelapor." };
}
