"use client";

import { useActionState } from "react";
import { BANKS } from "@/config/banks";
import { submitClaim, type ClaimState } from "./actions";

export function ClaimForm({ claimId }: { claimId: string }) {
  const [state, action, pending] = useActionState<ClaimState, FormData>(submitClaim.bind(null, claimId), null);
  if (state?.ok) return null;
  return (
    <form action={action} className="mt-[16px] grid gap-[14px] sm:grid-cols-2">
      <label className="grid gap-[8px]">
        <span className="text-[11px] font-bold tracking-[0.08em] text-muted">BANK / DOMPET DIGITAL *</span>
        <select name="bank_name" required defaultValue="" className="field">
          <option value="" disabled>Pilih</option>
          {BANKS.map((b) => <option key={b}>{b}</option>)}
        </select>
      </label>
      <label className="grid gap-[8px]">
        <span className="text-[11px] font-bold tracking-[0.08em] text-muted">NOMOR REKENING / AKUN *</span>
        <input name="account_number" required inputMode="numeric" maxLength={24} autoComplete="off" className="field" placeholder="1234567890" />
      </label>
      <label className="grid gap-[8px] sm:col-span-2">
        <span className="text-[11px] font-bold tracking-[0.08em] text-muted">NAMA PEMILIK REKENING *</span>
        <input name="account_name" required maxLength={80} autoComplete="name" className="field" placeholder="Sesuai buku tabungan" />
      </label>
      <label className="flex gap-[10px] text-[12px] leading-[1.5] text-muted sm:col-span-2">
        <input type="checkbox" name="confirm" required className="mt-[3px] accent-fg" />
        <span>Data rekening ini milik saya. Saya mengerti admin dapat menghubungi saya untuk verifikasi sebelum dana ditransfer.</span>
      </label>
      {state?.error && <p role="alert" className="text-[12px] text-wanted sm:col-span-2">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary sm:col-span-2">{pending ? "Mengirim…" : "Kirim data pencairan"}</button>
    </form>
  );
}
