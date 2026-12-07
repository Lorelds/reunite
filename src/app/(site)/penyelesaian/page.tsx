import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import { StatusBadge } from "@/components/status-badge";
import { formatRupiah, refundAmount } from "@/lib/fees";
import { getOwnReport } from "@/lib/own-report";
import { supabaseService } from "@/lib/supabase/server";
import { formatEventDate } from "@/lib/reports";
import { resolveCase, withdrawReport } from "./actions";
import { CloseForm } from "./close-form";

export const metadata = { title: "Penyelesaian Kasus — REUNITE" };

const CLOSED = ["resolved", "archived"];

async function Resolution({ searchParams }: PageProps<"/penyelesaian">) {
  const id = (await searchParams).laporan;
  if (typeof id !== "string") redirect("/laporan-saya");
  const own = await getOwnReport(id);
  if (!own) notFound();
  const r = own.report;
  const name = r.full_name ?? "Identitas belum diketahui";
  const db = supabaseService();
  const [{ data: bounty }, { data: tips }, { data: paid }] = await Promise.all([
    db.from("bounties").select("amount_idr").eq("report_id", r.id).eq("status", "active").maybeSingle(),
    db
      .from("sightings")
      .select("id, sender_id, sender_name, location, created_at")
      .eq("report_id", r.id)
      .not("sender_id", "is", null)
      .neq("sender_id", own.user.id)
      .order("created_at", { ascending: false }),
    db.from("payments").select("bounty_idr, commission_idr, post_fee_idr").eq("report_id", r.id).eq("status", "paid"),
  ]);
  // What archiving gives back: the gift of thanks only; the commission (and a posting fee
  // paid before reports were free) is kept.
  const archiveRefund = (paid ?? []).reduce((n, p) => n + refundAmount(p, "bounty_only"), 0);
  const archiveKept = (paid ?? []).reduce((n, p) => n + p.post_fee_idr + p.commission_idr, 0);
  // One choice per person: their latest tip stands for them.
  const finders = [...new Map((tips ?? []).map((t) => [t.sender_id, t])).values()];

  return (
    <>
      <section className="flex items-center gap-[16px] rounded-card border border-line bg-panel p-[14px]">
        <span className="relative block size-[72px] shrink-0 overflow-hidden rounded-[6px] bg-ink-raised">
          {r.photo_url && <Image src={r.photo_url} alt="" fill sizes="72px" className={`object-cover ${r.face_blur ? "blur-md" : ""}`} unoptimized={r.photo_url.startsWith("http")} />}
        </span>
        <div className="min-w-0">
          <StatusBadge kind={r.kind} />
          <p className="mt-[6px] truncate font-display text-[18px]">{name}</p>
          <p className="text-[12px] text-muted">#{r.case_code} · {r.city} · {formatEventDate(r.event_at)}</p>
        </div>
      </section>

      {CLOSED.includes(r.status) ? (
        <p className="mt-[18px] rounded-card border border-line p-[20px] text-[13px] text-muted">
          Kasus ini sudah ditutup. Data dan fotonya tidak lagi tampil di direktori publik.
        </p>
      ) : (
        <div className="mt-[18px] grid gap-[16px] desk:grid-cols-2">
          <section className={`rounded-card border p-[20px] ${r.status === "published" ? "border-found/50" : "border-line opacity-60"}`}>
            <p className="text-[10px] font-bold tracking-[0.12em] text-found">SUDAH BERTEMU KEMBALI</p>
            <h2 className="mt-[8px] font-display text-[22px]">Tandai kasus selesai</h2>
            <ul className="mt-[12px] grid gap-[6px] text-[13px] text-muted">
              <li>· Kasus langsung hilang dari direktori dan pencarian.</li>
              <li>· Foto dipindah ke penyimpanan privat, tautan publiknya mati.</li>
              <li>· Petunjuk yang sudah masuk tetap ada di Kotak Masuk Anda.</li>
            </ul>
            {r.status === "published" ? (
              <CloseForm
                action={resolveCase.bind(null, r.id)}
                confirmLabel={`Saya pelapor kasus ini dan ${r.kind === "missing" ? name : "orang ini"} sudah kembali dengan aman.`}
                submitLabel="Konfirmasi kasus selesai"
                tone="primary"
              >
                {bounty && (
                  <fieldset className="grid gap-[8px] rounded-card border border-amber-600/50 bg-amber-950/20 p-[14px]">
                    <legend className="px-[4px] text-[10px] font-bold tracking-[0.08em] text-amber-400">
                      TANDA KASIH {formatRupiah(bounty.amount_idr)} · SIAPA YANG MENEMUKAN?
                    </legend>
                    {finders.map((f) => (
                      <label key={f.id} className="flex gap-[10px] rounded-[6px] border border-line bg-panel p-[10px] text-[12px]">
                        <input type="radio" name="finder" value={f.id} required className="mt-[2px] accent-fg" />
                        <span>
                          <span className="block font-bold">{f.sender_name ?? "Pengirim tanpa nama"}</span>
                          <span className="block text-muted">Petunjuk {formatEventDate(f.created_at)} · {f.location}</span>
                        </span>
                      </label>
                    ))}
                    <label className="flex gap-[10px] rounded-[6px] border border-line bg-panel p-[10px] text-[12px]">
                      <input type="radio" name="finder" value="none" required className="mt-[2px] accent-fg" />
                      <span>
                        <span className="block font-bold">Tidak ada penemu dari REUNITE</span>
                        <span className="block text-muted">Tanda kasih {formatRupiah(bounty.amount_idr)} dikembalikan ke Anda.</span>
                      </span>
                    </label>
                    <p className="text-[11px] text-faint">
                      Hanya pengirim petunjuk yang masuk ke akun REUNITE yang bisa dipilih. Tanda kasih diserahkan setelah penemu
                      mengisi rekening dan admin memverifikasi.
                    </p>
                  </fieldset>
                )}
              </CloseForm>
            ) : (
              <p className="mt-[16px] text-[12px] text-faint">Hanya untuk kasus yang sudah dipublikasikan.</p>
            )}
          </section>

          <section className="rounded-card border border-line p-[20px]">
            <p className="text-[10px] font-bold tracking-[0.12em] text-muted">TARIK LAPORAN</p>
            <h2 className="mt-[8px] font-display text-[22px]">Arsipkan tanpa penyelesaian</h2>
            <p className="mt-[12px] text-[13px] leading-[1.6] text-muted">
              Untuk laporan yang salah kirim atau tidak lagi diperlukan. Laporan disimpan sebagai arsip dan tidak bisa
              dipublikasikan ulang. Buat laporan baru bila diperlukan.
            </p>
            {(paid ?? []).length > 0 && (
              <p className="mt-[12px] rounded-[6px] border border-line bg-panel px-[12px] py-[10px] text-[12px] leading-[1.6]">
                {archiveRefund > 0 ? (
                  <>Dana yang dikembalikan: <strong className="text-fg">{formatRupiah(archiveRefund)}</strong> (tanda kasih) ke metode pembayaran asal.</>
                ) : (
                  <>Tidak ada dana yang dikembalikan.</>
                )}{" "}
                <span className="text-muted">Komisi platform ({formatRupiah(archiveKept)}) tidak dikembalikan.</span>
              </p>
            )}
            <CloseForm
              action={withdrawReport.bind(null, r.id)}
              confirmLabel="Saya mengerti laporan ini akan diarsipkan dan tidak tampil lagi."
              submitLabel="Arsipkan laporan"
              tone="ghost"
            />
          </section>
        </div>
      )}
    </>
  );
}

export default function ResolutionPage(props: PageProps<"/penyelesaian">) {
  return (
    <div className="mx-auto max-w-[900px] px-[14px] pb-[60px] pt-[32px] desk:px-[34px] desk:pt-[48px]">
      <header className="mb-[24px] border-b border-line pb-[24px]">
        <Link href="/laporan-saya" className="text-[12px] text-muted hover:text-fg">← Laporan Saya</Link>
        <p className="eyebrow mt-[16px] text-[10px]">Case Resolution & Privacy</p>
        <h1 className="mt-[10px] font-display text-[30px] tracking-[-0.03em] desk:text-[40px]">Tutup kasus</h1>
        <p className="mt-[8px] text-[13px] text-muted">Setelah ditutup, data orang tersebut tidak lagi bisa dilihat publik.</p>
      </header>
      <Suspense fallback={<PageLoading />}>
        <Resolution {...props} />
      </Suspense>
    </div>
  );
}
