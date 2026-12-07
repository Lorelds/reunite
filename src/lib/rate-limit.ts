import "server-only";
import { supabaseService } from "@/lib/supabase/server";

// Counted from the rows themselves, so it holds across server instances. Signed-in
// people are limited per account; anonymous ones share one allowance per case.
export const LIMITS = { tipsPerAccountHour: 5, anonTipsPerCaseHour: 20, openAnonFlagsPerCase: 10 };

const anHourAgo = () => new Date(Date.now() - 3_600_000).toISOString();

export async function tooManyTips(reportId: string, userId: string | null) {
  const base = supabaseService().from("sightings").select("id", { count: "exact", head: true }).eq("report_id", reportId).gte("created_at", anHourAgo());
  const { count } = await (userId ? base.eq("sender_id", userId) : base.is("sender_id", null));
  return (count ?? 0) >= (userId ? LIMITS.tipsPerAccountHour : LIMITS.anonTipsPerCaseHour);
}

// True when another flag would tell the moderator nothing new: this account already has
// one waiting, or enough anonymous ones are.
export async function flagAlreadyWaiting(reportId: string, userId: string | null) {
  const base = supabaseService().from("hoax_flags").select("id", { count: "exact", head: true }).eq("report_id", reportId).is("resolved_at", null);
  const { count } = await (userId ? base.eq("flagged_by", userId) : base.is("flagged_by", null));
  return (count ?? 0) >= (userId ? 1 : LIMITS.openAnonFlagsPerCase);
}
