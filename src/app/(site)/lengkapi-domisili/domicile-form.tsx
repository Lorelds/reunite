"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { CITIES } from "@/lib/report-schema";
import { saveDomicile } from "../masuk/actions";

export function DomicileForm({ next }: { next: string }) {
  const [state, action] = useActionState(saveDomicile, null);
  return (
    <form action={action} className="mt-[24px] grid gap-[14px]">
      <input type="hidden" name="lanjut" value={next} />
      <label className="grid gap-[8px]">
        <span className="eyebrow text-[10px]">Kota domisili</span>
        <select name="domicile" required defaultValue="" className="field">
          <option value="" disabled>Pilih kota</option>
          {CITIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      {state?.error && <p role="alert" className="text-[12px] text-wanted">{state.error}</p>}
      <SubmitButton pendingLabel="Menyimpan" className="btn btn-primary h-[46px]">Simpan & Lanjutkan</SubmitButton>
    </form>
  );
}
