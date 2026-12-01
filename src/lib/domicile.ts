import { z } from "zod";
import { CITIES } from "@/lib/report-schema";

// The city a user lives in, kept in their auth profile. The directory opens on cases
// around it so people see who is missing near them first.
export const DOMICILE = z.enum(CITIES, { message: "Pilih kota domisili Anda." });

export type Domicile = z.infer<typeof DOMICILE>;

export function domicileOf(user: { user_metadata?: Record<string, unknown> } | null | undefined): Domicile | null {
  const parsed = DOMICILE.safeParse(user?.user_metadata?.domicile);
  return parsed.success ? parsed.data : null;
}

// The directory's city filter: an explicit choice in the URL wins, including an empty
// one ("Semua lokasi"); with no choice made, a signed-in user sees their own city.
export function directoryCity(kotaParam: string | string[] | undefined, domicile: Domicile | null) {
  if (typeof kotaParam === "string") return kotaParam.trim() || undefined;
  return domicile ?? undefined;
}
