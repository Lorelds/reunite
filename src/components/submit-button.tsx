"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

// Server actions take a second or more on Vercel. Without visible progress people
// tap again or refresh, so every form button locks and says what it is doing.
export function SubmitButton({ children, pendingLabel, className, title }: { children: ReactNode; pendingLabel: string; className?: string; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className} title={title}>
      {pending ? <Spinner label={pendingLabel} /> : children}
    </button>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-[8px]">
      <svg className="size-[14px] animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {label}…
    </span>
  );
}
