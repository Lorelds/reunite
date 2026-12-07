import Link from "next/link";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import { formatRupiah } from "@/lib/fees";
import { formatEventDate } from "@/lib/reports";
import { currentUser, supabaseService } from "@/lib/supabase/server";
import { ClaimForm } from "./claim-form";

export const metadata = { title: "Klaim Tanda Kasih — REUNITE" };

type Claim = {
  id: string;
  amount_idr: number;
  status: "awaiting_details" | "submitted" | "paid" | "cancelled";
  bank_name: string | null;
  account_number: string | null;
  created_at: string;
  submitted_at: string | null;
  paid_at: string | null;
  reports: { case_code: string; full_name: string | null };
};

const STEPS = ["Keluarga mengonfirmasi", "Data rekening dikirim", "Diverifikasi & ditransfer"];

function stepOf(c: Claim) {
  return c.status === "paid" ? 3 : c.status === "submitted" ? 2 : 1;
}

function masked(n: string | null) {
  return n ? `•••• ${n.slice(-4)}` : "";
}

async function Claims() {
  const user = await currentUser();
  const { data } = await supabaseService()
    .from("reward_claims")
    .select("id, amount_idr, status, bank_name, account_number, created_at, submitted_at, paid_at, reports(case_code, full_name)")
    .eq("finder_id", user!.id)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false });
  const claims = (data ?? []) as unknown as Claim[];

  if (claims.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-line p-[40px] text-center">
        <p className="font-display text-[20px]">Belum ada tanda kasih untuk Anda.</p>
        <p className="mx-auto mt-[6px] max-w-[460px] text-[13px] text-muted">
          Jika petunjuk Anda membantu sebuah keluarga, mereka dapat memilih Anda sebagai penemu saat menutup kasus. Tanda kasihnya
          akan muncul di sini. Kirim petunjuk saat sudah masuk ke akun agar bisa dipilih.
        </p>
        <Link href="/" className="btn btn-ghost mt-[16px]">Lihat kasus aktif</Link>
      </div>
    );
  }

  return (
    <ul className="grid gap-[16px]">
      {claims.map((c) => {
        const step = stepOf(c);
        return (
          <li key={c.id} className="rounded-card border border-line bg-panel p-[20px]">
            <div className="flex flex-col gap-[10px] sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[10px] font-bold tracking-[0.08em] text-found">TANDA KASIH PENEMU · KASUS #{c.reports.case_code}</p>
                <p className="mt-[6px] font-display text-[20px]">{c.reports.full_name ?? "Orang ditemukan"} sudah kembali.</p>
                <p className="text-[12px] text-muted">Dikonfirmasi keluarga {formatEventDate(c.created_at)}</p>
              </div>
              <p className="font-display text-[28px] font-bold">{formatRupiah(c.amount_idr)}</p>
            </div>
            <ol className="mt-[16px] grid grid-cols-3 gap-[6px]">
              {STEPS.map((s, i) => (
                <li key={s} className="text-[11px]">
                  <span className={`block h-[3px] rounded-full ${i < step ? "bg-found" : "bg-line"}`} />
                  <span className={`mt-[6px] block ${i < step ? "text-fg" : "text-faint"}`}>{s}</span>
                </li>
              ))}
            </ol>
            {c.status === "awaiting_details" && <ClaimForm claimId={c.id} />}
            {c.status === "submitted" && (
              <p className="mt-[16px] text-[13px] text-muted">
                Data terkirim {c.submitted_at && formatEventDate(c.submitted_at)} ke {c.bank_name} {masked(c.account_number)}. Admin
                memverifikasi dalam 1–3 hari kerja sebelum dana ditransfer.
              </p>
            )}
            {c.status === "paid" && (
              <p className="mt-[16px] text-[13px] text-found">
                Ditransfer ke {c.bank_name} {masked(c.account_number)} pada {c.paid_at && formatEventDate(c.paid_at)}. Terima kasih sudah membantu.
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function ClaimPage() {
  return (
    <div className="mx-auto max-w-[900px] px-[14px] pb-[60px] pt-[32px] desk:px-[34px] desk:pt-[48px]">
      <header className="mb-[24px] border-b border-line pb-[24px]">
        <p className="eyebrow text-[10px]">Finder Reward Claim</p>
        <h1 className="mt-[10px] font-display text-[30px] tracking-[-0.03em] desk:text-[40px]">Klaim Tanda Kasih</h1>
        <p className="mt-[8px] text-[13px] text-muted">Tanda kasih dari keluarga, dititipkan sejak laporan dibuat dan diserahkan setelah pertemuan dikonfirmasi.</p>
      </header>
      <Suspense fallback={<PageLoading />}>
        <Claims />
      </Suspense>
    </div>
  );
}
