import { z } from "zod";
import { PRICING } from "@/config/pricing";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
// Images are shrunk in the browser; PDFs cannot be, and one request must stay under Vercel's 4.5 MB.
export const MAX_PDF_BYTES = 3 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png"];
export const KTP_TYPES = ["image/jpeg", "image/png", "application/pdf"];

export const CITIES = [
  "Surabaya", "Sidoarjo", "Gresik", "Malang", "Kediri", "Jember", "Madiun",
  "Jakarta Selatan", "Jakarta Pusat", "Jakarta Barat", "Jakarta Timur", "Jakarta Utara",
  "Bogor", "Depok", "Tangerang", "Bekasi", "Bandung", "Semarang", "Yogyakarta", "Solo",
] as const;

// Where the pin map opens for each city, before the reporter drops a pin.
export const CITY_CENTERS: Record<(typeof CITIES)[number], [number, number]> = {
  Surabaya: [-7.2575, 112.7521], Sidoarjo: [-7.4478, 112.7183], Gresik: [-7.1566, 112.6555], Malang: [-7.9666, 112.6326],
  Kediri: [-7.848, 112.0178], Jember: [-8.1724, 113.7003], Madiun: [-7.6298, 111.5239],
  "Jakarta Selatan": [-6.2615, 106.8106], "Jakarta Pusat": [-6.1865, 106.8343], "Jakarta Barat": [-6.1674, 106.7637],
  "Jakarta Timur": [-6.225, 106.9004], "Jakarta Utara": [-6.1384, 106.866], Bogor: [-6.595, 106.8166], Depok: [-6.4025, 106.7942],
  Tangerang: [-6.1783, 106.6319], Bekasi: [-6.2383, 106.9756], Bandung: [-6.9175, 107.6191], Semarang: [-6.9667, 110.4167],
  Yogyakarta: [-7.7956, 110.3695], Solo: [-7.5755, 110.8243],
};

const text = (max: number) => z.string().trim().max(max);
const required = (label: string, max = 200) => text(max).min(1, `${label} wajib diisi.`);
const optional = (max = 300) =>
  text(max)
    .optional()
    .transform((v) => (v ? v : null));

// The same limits the server applies, checked in the browser the moment a file is
// picked so a report is not refused only after it has been filled in.
export function fileProblem(file: File, types: string[], label: string): string | null {
  if (!types.includes(file.type)) {
    const allowed = types.includes("application/pdf") ? "JPG, PNG, atau PDF" : "JPG atau PNG";
    return `Format ${label.toLowerCase()} tidak didukung. Gunakan ${allowed}.`;
  }
  if (file.type === "application/pdf" && file.size > MAX_PDF_BYTES) return `${label} PDF maksimal 3 MB. Foto (JPG/PNG) boleh lebih besar karena dikecilkan otomatis.`;
  if (file.size > MAX_UPLOAD_BYTES) return `${label} maksimal 10 MB.`;
  return null;
}

const file = (types: string[], label: string) =>
  z
    .instanceof(File)
    .refine((f) => f.size > 0, `${label} wajib diunggah.`)
    .refine((f) => f.size <= MAX_UPLOAD_BYTES, `${label} maksimal 10 MB.`)
    .refine((f) => types.includes(f.type), `Format ${label.toLowerCase()} tidak didukung.`)
    .refine((f) => f.type !== "application/pdf" || f.size <= MAX_PDF_BYTES, `${label} PDF maksimal 3 MB.`);

const optionalFile = (types: string[], label: string) =>
  z
    .instanceof(File)
    .optional()
    .transform((f) => (f && f.size > 0 ? f : undefined))
    .refine((f) => !f || f.size <= MAX_UPLOAD_BYTES, `${label} maksimal 10 MB.`)
    .refine((f) => !f || types.includes(f.type), `Format ${label.toLowerCase()} tidak didukung.`)
    .refine((f) => !f || f.type !== "application/pdf" || f.size <= MAX_PDF_BYTES, `${label} PDF maksimal 3 MB.`);

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .refine((v) => /^(\+62|62|0)8\d{7,12}$/.test(v), "Nomor HP tidak valid. Contoh: 0812 3456 7890.");

// Optional whole number; an empty box means unknown, not zero.
const measure = (min: number, max: number, message: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= min && v <= max), message);

const city = z.enum(CITIES, { message: "Pilih kota dari daftar." });

const consent = z.literal("on", { message: "Anda harus menyetujui pernyataan data dan izin publikasi." });

const eventAt = z
  .string()
  .min(1, "Waktu wajib diisi.")
  .transform((v) => new Date(`${v}:00+07:00`))
  .refine((d) => !Number.isNaN(d.getTime()), "Waktu tidak valid.")
  .refine((d) => d.getTime() <= Date.now() + 60_000, "Waktu tidak boleh di masa depan.");

const bounty = z
  .string()
  .optional()
  .transform((v) => (v ? Number(v) : 0))
  .refine((v) => v === 0 || (Number.isSafeInteger(v) && v >= PRICING.BOUNTY_MIN_IDR && v <= PRICING.BOUNTY_MAX_IDR), "Nominal bounty tidak valid.");

// Optional pin. Both or neither, and inside Indonesia's bounding box.
const coord = (min: number, max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= min && v <= max), "Titik peta di luar wilayah Indonesia.");
const pin = { lat: coord(-11.5, 6.5), lng: coord(94.5, 141.5) };
const pinTogether = (d: { lat: number | null; lng: number | null }) => (d.lat === null) === (d.lng === null);

export const MISSING_REPORT = z.object({
  photo: file(PHOTO_TYPES, "Foto"),
  full_name: required("Nama lengkap", 120),
  age: z.coerce.number({ message: "Usia wajib diisi." }).int().min(0, "Usia tidak valid.").max(120, "Usia tidak valid."),
  gender: z.enum(["Laki-laki", "Perempuan"], { message: "Pilih jenis kelamin." }),
  nationality: text(60).default("Indonesia"),
  event_at: eventAt,
  city,
  address: required("Alamat / patokan lokasi", 200),
  features: required("Ciri khusus", 500),
  height_cm: measure(30, 250, "Tinggi harus 30–250 cm."),
  weight_kg: measure(2, 300, "Berat harus 2–300 kg."),
  hair: optional(60),
  clothing: optional(300),
  chronology: optional(1500),
  reporter_name: required("Nama pelapor", 120),
  reporter_relation: optional(60),
  contact_phone: phone,
  ktp: file(KTP_TYPES, "KTP / surat keterangan"),
  bounty_idr: bounty,
  consent,
  ...pin,
}).refine(pinTogether, { message: "Titik peta tidak lengkap.", path: ["lat"] });

export const FOUND_REPORT = z.object({
  photo: file(PHOTO_TYPES, "Foto"),
  photo_blurred: optionalFile(["image/jpeg"], "Foto buram"),
  face_blur: z.string().optional().transform((v) => v === "on"),
  full_name: optional(120),
  age_range: required("Perkiraan usia", 40),
  gender: z.enum(["Laki-laki", "Perempuan"], { message: "Pilih jenis kelamin." }),
  event_at: eventAt,
  city,
  address: required("Lokasi ditemukan", 200),
  features: required("Ciri khusus", 500),
  clothing: optional(300),
  condition: required("Kondisi", 200),
  shelter_name: optional(120),
  shelter_address: optional(200),
  reporter_name: required("Nama pelapor", 120),
  reporter_relation: optional(60),
  contact_phone: phone,
  ktp: optionalFile(KTP_TYPES, "Kartu identitas"),
  consent,
  ...pin,
}).refine(pinTogether, { message: "Titik peta tidak lengkap.", path: ["lat"] });

export function formToObject(form: FormData) {
  const out: Record<string, FormDataEntryValue> = {};
  for (const [k, v] of form.entries()) {
    if (v instanceof File && v.size === 0 && v.name === "") continue;
    out[k] = v;
  }
  return out;
}
