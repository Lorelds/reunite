import "server-only";
import type { DirectoryFilters } from "@/lib/directory-filters";
import { supabaseServer, supabaseService } from "@/lib/supabase/server";

export type ReportKind = "missing" | "found";
export type ReportStatus = "awaiting_payment" | "pending_review" | "published" | "rejected" | "resolved" | "archived";

export type Report = {
  id: string;
  case_code: string;
  kind: ReportKind;
  status: ReportStatus;
  full_name: string | null;
  age: number | null;
  age_range: string | null;
  gender: string | null;
  event_at: string;
  city: string;
  address: string;
  features: string;
  height_cm: number | null;
  weight_kg: number | null;
  hair: string | null;
  clothing: string | null;
  chronology: string | null;
  condition: string | null;
  shelter_name: string | null;
  shelter_address: string | null;
  reporter_name: string;
  reporter_relation: string | null;
  photo_url: string | null;
  face_blur: boolean;
  created_at: string;
  published_at: string | null;
  reject_reason: string | null;
  lat?: number | null;
  lng?: number | null;
  // Only on rows loaded with the service role (never in PUBLIC_COLUMNS).
  photo_private_path?: string | null;
  resolved_at?: string | null;
  archived_at?: string | null;
};


// Browsers may not read contact_phone or ktp_path (column grants, R-11), so name columns instead of "*".
const PUBLIC_COLUMNS =
  "id, case_code, kind, status, full_name, age, age_range, gender, event_at, city, address, features, height_cm, weight_kg, hair, clothing, chronology, condition, shelter_name, shelter_address, reporter_name, reporter_relation, photo_url, face_blur, created_at, published_at, reject_reason, lat, lng";

const PUBLIC_STATUSES: ReportStatus[] = ["published"];

function escapeLike(value: string) {
  return value.replace(/[%_,()]/g, " ");
}

export async function listDirectory(filters: DirectoryFilters) {
  const supabase = await supabaseServer();
  let query = supabase.from("reports").select(PUBLIC_COLUMNS).in("status", PUBLIC_STATUSES);

  if (filters.status === "dicari") query = query.eq("kind", "missing");
  if (filters.status === "ditemukan") query = query.eq("kind", "found");
  if (filters.kota) query = query.eq("city", filters.kota);
  if (filters.q) {
    const q = escapeLike(filters.q);
    query = query.or(`full_name.ilike.%${q}%,features.ilike.%${q}%,clothing.ilike.%${q}%`);
  }
  if (filters.area) query = query.ilike("address", `%${escapeLike(filters.area)}%`);
  // A reversed range (min 50, max 10) is read the way it was meant.
  const [ageFrom, ageTo] =
    filters.umin !== undefined && filters.umax !== undefined && filters.umin > filters.umax ? [filters.umax, filters.umin] : [filters.umin, filters.umax];
  if (ageFrom !== undefined) query = query.gte("age", ageFrom);
  if (ageTo !== undefined) query = query.lte("age", ageTo);
  if (filters.waktu !== "semua") {
    const since = new Date(Date.now() - Number(filters.waktu) * 86_400_000).toISOString();
    query = query.gte("event_at", since);
  }
  query = query.order("event_at", { ascending: filters.urut === "terlama" });

  const { data, error } = await query.limit(60);
  if (error) throw error;
  return (data ?? []) as Report[];
}

export async function directoryStats() {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("reports").select("kind, city").in("status", PUBLIC_STATUSES);
  if (error) throw error;
  const rows = data ?? [];
  const cities = [...new Set(rows.map((r) => r.city as string))].sort();
  return {
    total: rows.length,
    missing: rows.filter((r) => r.kind === "missing").length,
    found: rows.filter((r) => r.kind === "found").length,
    cities,
  };
}

export async function getPublicReport(caseCode: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("reports").select(PUBLIC_COLUMNS).eq("case_code", caseCode).in("status", PUBLIC_STATUSES).maybeSingle();
  if (error) throw error;
  return data as Report | null;
}

// A closed case is not readable by visitors; this only tells them it was closed, with no personal data.
export async function getClosedCase(caseCode: string) {
  const { data } = await supabaseService()
    .from("reports")
    .select("case_code, status")
    .eq("case_code", caseCode)
    .in("status", ["resolved", "archived"])
    .maybeSingle();
  return data as { case_code: string; status: "resolved" | "archived" } | null;
}

// Whether the reporter has paid a gift of thanks (tanda kasih). The amount is not
// shown in public: REUNITE is a place to help, not to hunt for money.
export async function offersGiftOfThanks(reportId: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("bounties").select("status").eq("report_id", reportId).eq("status", "active").maybeSingle();
  return Boolean(data);
}

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const TIME_FMT = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export function formatEventDate(iso: string) {
  const d = new Date(iso);
  return `${DATE_FMT.format(d)} · ${TIME_FMT.format(d)}`;
}

export function formatLongDate(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(
    new Date(iso),
  );
}
