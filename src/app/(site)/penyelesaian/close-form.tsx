"use client";

import { useActionState, type ReactNode } from "react";
import { SubmitButton } from "@/components/submit-button";
import type { CloseState } from "./actions";

export function CloseForm({
  action,
  confirmLabel,
  submitLabel,
  tone,
  children,
}: {
  action: (prev: CloseState, form: FormData) => Promise<CloseState>;
  confirmLabel: string;
  submitLabel: string;
  tone: "primary" | "ghost";
  children?: ReactNode;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="mt-[16px] grid gap-[12px]">
      {children}
      <label className="flex gap-[10px] text-[12px] leading-[1.5] text-muted">
        <input type="checkbox" name="confirm" required className="mt-[3px] accent-fg" />
        <span>{confirmLabel}</span>
      </label>
      {state?.error && <p role="alert" className="text-[12px] text-wanted">{state.error}</p>}
      <SubmitButton pendingLabel="Memproses" className={`btn ${tone === "primary" ? "btn-primary" : "btn-ghost"} w-full`}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
