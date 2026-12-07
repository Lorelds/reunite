import "server-only";
import { normalizePhone } from "@/lib/phone";
import { supabaseService } from "@/lib/supabase/server";

export const BLOCKED_MESSAGE = "Akun atau nomor ini diblokir karena laporan palsu. Hubungi admin REUNITE jika ini keliru.";

export async function isBlocked({ userId, phone }: { userId?: string | null; phone?: string | null }) {
  const checks: string[] = [];
  if (userId) checks.push(`and(kind.eq.user,value.eq.${userId})`);
  if (phone) checks.push(`and(kind.eq.phone,value.eq.${normalizePhone(phone)})`);
  if (!checks.length) return false;
  const { count } = await supabaseService().from("blocklist").select("id", { count: "exact", head: true }).or(checks.join(","));
  return (count ?? 0) > 0;
}

export async function block(entries: { kind: "user" | "phone"; value: string; label?: string | null }[], reason: string, adminId: string) {
  const rows = entries.map((e) => ({
    ...e,
    value: e.kind === "phone" ? normalizePhone(e.value) : e.value,
    reason,
    created_by: adminId,
  }));
  const { error } = await supabaseService().from("blocklist").upsert(rows, { onConflict: "kind,value", ignoreDuplicates: true });
  if (error) throw error;
}
