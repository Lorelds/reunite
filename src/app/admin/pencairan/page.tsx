import { Suspense } from "react";
import { SubmitButton } from "@/components/submit-button";
import { formatRupiah } from "@/lib/fees";
import { formatEventDate } from "@/lib/reports";
import { supabaseService } from "@/lib/supabase/server";
import { markClaimPaid } from "../actions";

export const metadata = { title: "Pencairan Tanda Kasih — REUNITE Admin" };

type Claim = {
  id: string;
  amount_idr: number;
  status: string;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  submitted_at: string | null;
  paid_at: string | null;
  finder_id: string;
  reports: { case_code: string; full_name: string | null; reporter_name: string };
  sightings: { sender_name: string | null; contact: string | null; location: string } | null;
};

async function Payouts() {
  const db = supabaseService();
  const { data } = await db
    .from("reward_claims")
    .select("id, amount_idr, status, bank_name, account_number, account_name, submitted_at, paid_at, finder_id, reports(case_code, full_name, reporter_name), sightings(sender_name, contact, location)")
    .in("status", ["submitted", "awaiting_details", "paid"])
    .order("created_at", { ascending: false })
    .limit(50);
  const claims = (data ?? []) as unknown as Claim[];
  const queue = claims.filter((c) => c.status === "submitted");
  const waiting = claims.filter((c) => c.status === "awaiting_details");
  const paid = claims.filter((c) => c.status === "paid");

  return (
    <>
      <dl className="mt-[20px] grid grid-cols-3 gap-px overflow-hidden rounded-card border border-line bg-line">
        {[
          ["Siap ditransfer", formatRupiah(queue.reduce((n, c) => n + c.amount_idr, 0))],
          ["Menunggu data penemu", String(waiting.length)],
          ["Sudah dibayarkan", String(paid.length)],
        ].map(([k, v]) => (
          <div key={k} className="bg-panel p-[16px]">
            <dt className="text-[11px] text-muted">{k}</dt>
            <dd className="font-display text-[24px]">{v}</dd>
          </div>
        ))}
      </dl>

      {queue.length === 0 ? (
        <p className="mt-[20px] rounded-card border border-dashed border-line p-[30px] text-center text-[13px] text-muted">
          Tidak ada klaim yang menunggu transfer.
        </p>
      ) : (
        <ul className="mt-[20px] grid gap-[12px]">
          {queue.map((c) => (
            <li key={c.id} className="grid grid-cols-[1fr_260px] gap-[18px] rounded-card border border-line bg-panel p-[16px] text-[12px]">
              <div>
                <p className="text-muted">#{c.reports.case_code} · {c.reports.full_name ?? "Orang ditemukan"} · dikonfirmasi oleh {c.reports.reporter_name}</p>
                <p className="mt-[6px] font-display text-[22px]">{formatRupiah(c.amount_idr)}</p>
                <p className="mt-[6px]">
                  {c.bank_name} · <span className="font-mono">{c.account_number}</span> · a.n. <strong>{c.account_name}</strong>
                </p>
                {c.sightings && (
                  <p className="mt-[6px] text-muted">
                    Petunjuk dari {c.sightings.sender_name ?? "pengirim tanpa nama"} ({c.sightings.contact ?? "tanpa kontak"}) di {c.sightings.location}
                  </p>
                )}
                <p className="mt-[6px] text-faint">Data dikirim {c.submitted_at && formatEventDate(c.submitted_at)}</p>
              </div>
              <form action={markClaimPaid.bind(null, c.id)} className="grid content-start gap-[8px]">
                <p className="text-[11px] text-muted">Cocokkan nama rekening dengan pengirim petunjuk, transfer, lalu tandai.</p>
                <SubmitButton pendingLabel="Menyimpan" className="btn btn-primary w-full">Tandai sudah ditransfer</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}

      {paid.length > 0 && (
        <section className="mt-[28px]">
          <h2 className="eyebrow text-[10px]">Riwayat pembayaran</h2>
          <ul className="mt-[10px] divide-y divide-line rounded-card border border-line text-[12px]">
            {paid.map((c) => (
              <li key={c.id} className="flex justify-between gap-[12px] px-[14px] py-[10px]">
                <span>#{c.reports.case_code} · {c.account_name} · {c.bank_name}</span>
                <span className="text-muted">{formatRupiah(c.amount_idr)} · {c.paid_at && formatEventDate(c.paid_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function PayoutPage() {
  return (
    <div>
      <p className="eyebrow text-[10px]">REUNITE / Secure Admin</p>
      <h1 className="mt-[8px] font-display text-[30px]">Pencairan Tanda Kasih</h1>
      <p className="mt-[6px] text-[13px] text-muted">Tanda kasih yang sudah dikonfirmasi keluarga dan dilengkapi rekening penemu.</p>
      <Suspense fallback={<p className="mt-[20px] text-muted">Memuat…</p>}>
        <Payouts />
      </Suspense>
    </div>
  );
}
