"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { DOMICILE, domicileOf } from "@/lib/domicile";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

export type AuthMode = "login" | "register";
export type LoginState = { step: "email" | "code"; mode: AuthMode; email?: string; name?: string; domicile?: string; error?: string; info?: string; sentAt?: number };

const EMAIL = z.string().trim().toLowerCase().email("Masukkan alamat email yang valid.");
const NAME = z.string().trim().min(2, "Masukkan nama lengkap Anda.").max(80, "Nama terlalu panjang.");
const CODE = z.string().regex(/^\d{6}$/, "Kode harus 6 digit angka.");

function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/laporan-saya";
}

export async function loginAction(prev: LoginState, form: FormData): Promise<LoginState> {
  const supabase = await supabaseServer();

  const mode: AuthMode = form.get("mode") === "register" ? "register" : "login";
  const rawName = typeof form.get("name") === "string" ? String(form.get("name")) : undefined;
  const rawDomicile = typeof form.get("domicile") === "string" ? String(form.get("domicile")) : undefined;

  if (form.get("intent") === "send") {
    const email = EMAIL.safeParse(form.get("email"));
    const kept = { name: rawName, domicile: rawDomicile };
    if (!email.success) return { step: "email", mode, ...kept, error: email.error.issues[0].message };
    let name: string | undefined;
    let domicile: string | undefined;
    if (mode === "register") {
      const parsed = NAME.safeParse(rawName);
      if (!parsed.success) return { step: "email", mode, email: email.data, ...kept, error: parsed.error.issues[0].message };
      const city = DOMICILE.safeParse(rawDomicile);
      if (!city.success) return { step: "email", mode, email: email.data, ...kept, error: city.error.issues[0].message };
      if (form.get("terms") !== "on") return { step: "email", mode, email: email.data, ...kept, error: "Setujui ketentuan layanan untuk membuat akun." };
      name = parsed.data;
      domicile = city.data;
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.data,
      options: mode === "register" ? { shouldCreateUser: true, data: { full_name: name, domicile } } : { shouldCreateUser: false },
    });
    if (error) {
      const noAccount = mode === "login" && /signups? not allowed|otp_disabled|not found/i.test(`${error.code ?? ""} ${error.message}`);
      return {
        step: "email",
        mode,
        email: email.data,
        name,
        domicile,
        error: noAccount ? "Email ini belum terdaftar. Buat akun lewat tab Registrasi." : sendErrorMessage(error),
      };
    }
    return { step: "code", mode, email: email.data, name, domicile, info: `Kode 6 digit dikirim ke ${email.data}.`, sentAt: Date.now() };
  }

  const email = EMAIL.safeParse(form.get("email"));
  const code = CODE.safeParse(form.getAll("digit").join(""));
  if (!email.success) return { step: "email", mode, error: email.error.issues[0].message };
  if (!code.success) return { step: "code", mode, email: email.data, error: code.error.issues[0].message };

  const { data, error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "email" });
  if (error) return { step: "code", mode, email: email.data, error: "Kode salah atau sudah kedaluwarsa." };
  const next = safeNext(form.get("lanjut"));
  // Accounts made before domicile existed are asked for it once.
  if (!domicileOf(data.user)) redirect(`/lengkapi-domisili?lanjut=${encodeURIComponent(next)}`);
  redirect(next);
}

export type DomicileState = { error?: string } | null;

export async function saveDomicile(_prev: DomicileState, form: FormData): Promise<DomicileState> {
  const user = await currentUser();
  if (!user) redirect("/masuk");
  const city = DOMICILE.safeParse(form.get("domicile"));
  if (!city.success) return { error: city.error.issues[0].message };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ data: { domicile: city.data } });
  if (error) return { error: "Domisili gagal disimpan. Coba lagi." };
  redirect(safeNext(form.get("lanjut")));
}

export async function logoutAction() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/");
}

// Supabase allows one code per email per 60 s and caps emails per hour for the whole
// project; both come back as 429. Say which one, so people wait instead of retrying.
function sendErrorMessage(error: { status?: number; code?: string; message: string }) {
  const wait = error.message.match(/after (\d+) seconds?/i);
  if (wait) return `Kode baru bisa diminta lagi dalam ${wait[1]} detik. Cek dulu email sebelumnya, termasuk folder Spam.`;
  if (error.status === 429 || /rate limit/i.test(`${error.code ?? ""} ${error.message}`)) {
    return "Terlalu banyak permintaan kode saat ini. Coba lagi dalam beberapa menit.";
  }
  return "Kode gagal dikirim. Tunggu sebentar lalu coba lagi.";
}
