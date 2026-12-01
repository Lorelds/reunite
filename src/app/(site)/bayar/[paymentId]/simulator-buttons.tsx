"use client";

import { useState, useTransition } from "react";
import { Spinner } from "@/components/submit-button";
import { simulate } from "./actions";

type Outcome = "paid" | "failed";

// The simulated gateway round trip takes a few seconds. Without feedback people tap
// again, and every extra tap is queued and replayed after the redirect.
export function SimulatorButtons({ paymentId }: { paymentId: string }) {
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<Outcome | null>(null);

  function run(outcome: Outcome) {
    if (pending) return;
    setChoice(outcome);
    startTransition(() => simulate(paymentId, outcome));
  }

  return (
    <div className="mt-[18px] grid gap-[10px] sm:grid-cols-2" aria-live="polite">
      <button type="button" onClick={() => run("paid")} disabled={pending} className="btn btn-primary w-full">
        {pending && choice === "paid" ? <Spinner label="Memproses pembayaran" /> : "Simulasikan pembayaran berhasil"}
      </button>
      <button type="button" onClick={() => run("failed")} disabled={pending} className="btn btn-ghost w-full">
        {pending && choice === "failed" ? <Spinner label="Memproses" /> : "Simulasikan gagal"}
      </button>
    </div>
  );
}
