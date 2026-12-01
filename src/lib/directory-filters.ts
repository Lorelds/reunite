import { z } from "zod";

// The filter form sends empty age boxes as "", which z.coerce turns into 0, so an
// untouched "max age" filtered out everyone. Empty means no limit.
const age = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.coerce.number().int().min(0).max(120).optional(),
).catch(undefined);

export const DIRECTORY_FILTERS = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  kota: z.string().trim().max(60).optional().catch(undefined),
  area: z.string().trim().max(80).optional().catch(undefined),
  status: z.enum(["semua", "dicari", "ditemukan"]).catch("semua"),
  umin: age,
  umax: age,
  waktu: z.enum(["semua", "7", "30", "90"]).catch("semua"),
  urut: z.enum(["terbaru", "terlama"]).catch("terbaru"),
});

export type DirectoryFilters = z.infer<typeof DIRECTORY_FILTERS>;
