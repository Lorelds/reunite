"use client";

import Image from "next/image";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { blurredCopy, setInputFiles, shrinkImage } from "@/lib/image-client";
import { KTP_TYPES, PHOTO_TYPES, fileProblem } from "@/lib/report-schema";
import type { SubmitState } from "./actions";

export type Step = { title: string; label: string; hint: string; fields: string[]; body: ReactNode };

export function Wizard({
  action,
  steps,
  submitLabel,
}: {
  action: (prev: SubmitState, form: FormData) => Promise<SubmitState>;
  steps: Step[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [current, setCurrent] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state?.fields ?? {};
  const firstErrorStep = steps.findIndex((s) => s.fields.some((f) => errors[f]));

  function stepValid(i: number) {
    const form = formRef.current;
    if (!form) return true;
    const section = form.querySelector<HTMLElement>(`[data-step="${i}"]`);
    const inputs = section?.querySelectorAll<HTMLInputElement>("input, select, textarea") ?? [];
    for (const el of inputs) {
      if (!el.checkValidity()) {
        el.reportValidity();
        return false;
      }
    }
    return true;
  }

  function go(to: number) {
    if (to > current && !stepValid(current)) return;
    setCurrent(to);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const shown = state?.fields && firstErrorStep >= 0 && firstErrorStep !== current && !pending ? firstErrorStep : current;

  // Passing the action through the form's action prop makes React 19 reset every field
  // once the action returns, so a single server-side error wiped the whole report,
  // photos included, and the emptied required photo on a hidden step then blocked the
  // next submit silently. Submitting by hand keeps what was typed and picked.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const invalid = steps.findIndex((_, i) => !stepComplete(i));
    if (invalid >= 0) {
      setCurrent(invalid);
      setTimeout(() => stepValid(invalid), 50);
      return;
    }
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  function stepComplete(i: number) {
    const section = formRef.current?.querySelector<HTMLElement>(`[data-step="${i}"]`);
    const inputs = section?.querySelectorAll<HTMLInputElement>("input, select, textarea") ?? [];
    return [...inputs].every((el) => el.checkValidity());
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="scroll-mt-[90px]">
      <ol className="grid grid-cols-5 gap-px overflow-hidden rounded-card border border-line bg-line" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>
        {steps.map((s, i) => (
          <li key={s.label} className="bg-panel">
            <button
              type="button"
              onClick={() => (i <= shown ? setCurrent(i) : go(i))}
              aria-current={i === shown ? "step" : undefined}
              className={`flex h-[46px] w-full items-center gap-[8px] px-[12px] text-left text-[12px] ${i === shown ? "border-b-2 border-fg text-fg" : "text-muted"}`}
            >
              <span className={`grid size-[20px] shrink-0 place-items-center rounded-full border text-[10px] ${i < shown ? "border-found text-found" : i === shown ? "border-fg bg-fg text-ink" : "border-line-strong"}`}>
                {i < shown ? "✓" : i + 1}
              </span>
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          </li>
        ))}
      </ol>

      {steps.map((s, i) => (
        <section key={s.label} data-step={i} hidden={i !== shown} className="mt-[28px] grid gap-[20px] desk:grid-cols-[40px_1fr]">
          <p className="text-[12px] font-bold text-muted">{String(i + 1).padStart(2, "0")}</p>
          <div>
            <h2 className="font-display text-[22px] tracking-[-0.01em]">{s.title}</h2>
            <p className="mt-[4px] text-[13px] text-muted">{s.hint}</p>
            <div className="mt-[20px]">{s.body}</div>
            <ErrorList errors={errors} fields={s.fields} />
          </div>
        </section>
      ))}

      {state?.error && (
        <p role="alert" className="mt-[20px] rounded-card border border-wanted/50 bg-wanted/10 p-[12px] text-[13px] text-wanted">
          {state.error}
        </p>
      )}

      <div className="mt-[32px] flex flex-col-reverse gap-[12px] border-t border-line pt-[20px] sm:flex-row sm:items-center sm:justify-between">
        {shown > 0 ? (
          <button type="button" onClick={() => setCurrent(shown - 1)} className="btn btn-ghost">
            ← Kembali
          </button>
        ) : (
          <span />
        )}
        {shown < steps.length - 1 ? (
          <button type="button" onClick={() => go(shown + 1)} className="btn btn-primary">
            Lanjut →
          </button>
        ) : (
          <button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? "Mengirim…" : submitLabel}
            {!pending && <Image src="/figma/icon-arrow.svg" alt="" width={14} height={14} className="invert" />}
          </button>
        )}
      </div>
    </form>
  );
}

function ErrorList({ errors, fields }: { errors: Record<string, string>; fields: string[] }) {
  const list = fields.map((f) => errors[f]).filter(Boolean);
  if (!list.length) return null;
  return (
    <ul role="alert" className="mt-[16px] list-disc pl-[18px] text-[12px] text-wanted">
      {list.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  );
}

export function Field({ label, name, required, children, wide }: { label: string; name: string; required?: boolean; children: ReactNode; wide?: boolean }) {
  return (
    <label htmlFor={name} className={`grid gap-[8px] ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-[11px] font-bold tracking-[0.08em] text-muted">
        {label.toUpperCase()}
        {required && " *"}
      </span>
      {children}
    </label>
  );
}

// "Now" in Indonesian western time, in the format a datetime-local input uses.
function jakartaNow() {
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  return parts.replace(" ", "T");
}

const FUTURE_MESSAGE = "Waktu tidak boleh di masa depan.";

// A disappearance cannot be scheduled: the picker stops at now and a typed future time
// is flagged at once, before the step can be left. The server checks it again.
export function PastDateTimeInput({ id }: { id: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ref.current) ref.current.max = jakartaNow();
  }, []);

  function check(input: HTMLInputElement) {
    input.max = jakartaNow();
    const future = input.value !== "" && input.value > input.max;
    input.setCustomValidity(future ? FUTURE_MESSAGE : "");
    setError(future ? FUTURE_MESSAGE : null);
  }

  return (
    <>
      <input ref={ref} id={id} name={id} type="datetime-local" required aria-invalid={!!error} className="field" onChange={(e) => check(e.currentTarget)} onBlur={(e) => check(e.currentTarget)} />
      {error && <span role="alert" className="text-[12px] text-wanted">{error}</span>}
    </>
  );
}

// With blurredName set, a pixelated copy is sent too, for photos shown blurred in public (R-24).
export function PhotoInput({ name, label, hint, accept, blurredName }: { name: string; label: string; hint: string; accept: string; blurredName?: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blurredRef = useRef<HTMLInputElement>(null);

  function reject(input: HTMLInputElement, message: string) {
    input.value = "";
    if (blurredRef.current) blurredRef.current.value = "";
    setFileName(null);
    setPreview(null);
    setError(message);
  }

  async function pick(input: HTMLInputElement) {
    const original = input.files?.[0];
    setError(null);
    if (blurredRef.current) blurredRef.current.value = "";
    if (!original) {
      setFileName(null);
      setPreview(null);
      return;
    }
    if (!PHOTO_TYPES.includes(original.type)) return reject(input, fileProblem(original, PHOTO_TYPES, "Foto")!);
    setFileName(original.name);
    setPreview(URL.createObjectURL(original));
    setBusy(true);
    try {
      setInputFiles(input, [await shrinkImage(original)]);
      if (blurredRef.current) setInputFiles(blurredRef.current, [await blurredCopy(original)]);
    } catch {
      // Unreadable in this browser: the original goes as it is, if it is within the limit.
    } finally {
      setBusy(false);
    }
    const sent = input.files?.[0];
    const tooBig = sent && fileProblem(sent, PHOTO_TYPES, "Foto");
    if (tooBig) reject(input, tooBig);
  }
  return (
    <label className="flex cursor-pointer flex-col gap-[16px] rounded-card border border-dashed border-line-strong p-[14px] hover:border-muted sm:flex-row sm:items-center">
      <span className="relative grid h-[160px] w-full shrink-0 place-items-center overflow-hidden rounded-[6px] bg-ink-raised sm:w-[160px]">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Pratinjau foto" className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="text-[24px] text-faint">↑</span>
        )}
      </span>
      <span>
        <span className="block text-[14px] font-bold">{fileName ?? label}</span>
        <span className="mt-[4px] block text-[12px] text-muted">Tarik foto ke sini atau pilih dari perangkat</span>
        <span className="mt-[4px] block text-[11px] text-faint">{busy ? "Mengecilkan foto…" : hint}</span>
      </span>
      <input type="file" name={name} accept={accept} required className="sr-only" onChange={(e) => pick(e.currentTarget)} />
      {blurredName && <input ref={blurredRef} type="file" name={blurredName} hidden tabIndex={-1} aria-hidden />}
      {error && <span role="alert" className="block text-[12px] text-wanted sm:basis-full">{error}</span>}
    </label>
  );
}

export function DocInput({ name, required }: { name: string; required?: boolean }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(input: HTMLInputElement) {
    const f = input.files?.[0];
    setError(null);
    setFileName(f?.name ?? null);
    if (!f) return;
    if (f.type !== "application/pdf" && KTP_TYPES.includes(f.type)) {
      try {
        setInputFiles(input, [await shrinkImage(f)]);
      } catch {
        // Unreadable in this browser: the original goes as it is, if it is within the limit.
      }
    }
    const problem = fileProblem(input.files?.[0] ?? f, KTP_TYPES, "KTP");
    if (problem) {
      input.value = "";
      setFileName(null);
      setError(problem);
    }
  }

  return (
    <div>
      <label className="flex cursor-pointer items-center justify-between gap-[12px] rounded-card border border-dashed border-line-strong p-[14px]">
        <span>
          <span className="block text-[13px] font-bold">{fileName ?? `Unggah KTP / Surat Keterangan${required ? " *" : " (opsional)"}`}</span>
          <span className="mt-[2px] block text-[11px] text-muted">JPG, PNG, atau PDF maks. 3 MB · disimpan privat, hanya untuk tim verifikasi</span>
        </span>
        <span className="btn btn-ghost min-h-[34px] text-[12px]">Pilih dokumen</span>
        <input
          type="file"
          name={name}
          accept="image/jpeg,image/png,application/pdf"
          required={required}
          className="sr-only"
          onChange={(e) => pick(e.currentTarget)}
        />
      </label>
      {error && <p role="alert" className="mt-[6px] text-[12px] text-wanted">{error}</p>}
    </div>
  );
}

export function Consent() {
  return (
    <label className="mt-[20px] flex gap-[10px] text-[12px] leading-[1.5] text-muted">
      <input type="checkbox" name="consent" required className="mt-[3px] accent-fg" />
      <span>
        Saya menyatakan data ini benar dan saya berhak melaporkannya. Saya mengizinkan REUNITE menampilkan foto dan
        informasi kasus secara publik setelah diverifikasi, termasuk nama saya dan hubungan saya, dan meminta laporan
        diarsipkan setelah orang tersebut ditemukan. Nomor kontak dan dokumen identitas tidak pernah ditampilkan ke
        publik (UU PDP No. 27/2022).
      </span>
    </label>
  );
}
