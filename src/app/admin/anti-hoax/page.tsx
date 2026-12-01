import Link from "next/link";
import { Suspense } from "react";
import { StatusBadge } from "@/components/status-badge";
import { SubmitButton } from "@/components/submit-button";
import { formatEventDate, type ReportKind } from "@/lib/reports";
import { supabaseService } from "@/lib/supabase/server";
import { addPhoneBlock, dismissHoaxFlags, takeDownHoax, unblock } from "../actions";

export const metadata = { title: "Anti-Hoax & Blacklist — REUNITE Admin" };

type Flag = {
  id: string;
  reason: string;
  created_at: string;
  reports: {
    id: string;
    case_code: string;
    kind: ReportKind;
    status: string;
    full_name: string | null;
    reporter_id: string | null;
    reporter_name: string;
    contact_phone: string;
  };
};

type Entry = { id: string; kind: "user" | "phone"; value: string; label: string | null; reason: string; created_at: string };

function maskPhone(p: string) {
  return p.length > 6 ? `${p.slice(0, 4)}••••${p.slice(-3)}` : p;
}

async function Board() {
  const db = supabaseService();
  const [{ data: flagRows }, { data: entries }, { count: takenDown }] = await Promise.all([
    db
      .from("hoax_flags")
      .select("id, reason, created_at, reports!inner(id, case_code, kind, status, full_name, reporter_id, reporter_name, contact_phone)")
      .is("resolved_at", null)
      .order("created_at", { ascending: false }),
    db.from("blocklist").select("id, kind, value, label, reason, created_at").order("created_at", { ascending: false }),
    db.from("reports").select("id", { count: "exact", head: true }).eq("taken_down_as_hoax", true),
  ]);
  const flags = (flagRows ?? []) as unknown as Flag[];

  // One card per report, most-flagged first.
  const byReport = new Map<string, { report: Flag["reports"]; flags: Flag[] }>();
  for (const f of flags) {
    const g = byReport.get(f.reports.id) ?? { report: f.reports, flags: [] };
    g.flags.push(f);
    byReport.set(f.reports.id, g);
  }
  const groups = [...byReport.values()].sort((a, b) => b.flags.length - a.flags.length);

  // Earlier hoax takedowns per reporter: a repeat offender is pre-selected for blocking.
  const reporterIds = [...new Set(groups.map((g) => g.report.reporter_id).filter((v): v is string => Boolean(v)))];
  const { data: history } = reporterIds.length
    ? await db.from("reports").select("reporter_id").eq("taken_down_as_hoax", true).in("reporter_id", reporterIds)
    : { data: [] };
  const priorHoaxes = new Map<string, number>();
  for (const h of history ?? []) priorHoaxes.set(h.reporter_id, (priorHoaxes.get(h.reporter_id) ?? 0) + 1);
  const blockedUsers = new Set((entries ?? []).filter((e) => e.kind === "user").map((e) => e.value));

  return (
    <>
      <dl className="mt-[20px] grid grid-cols-3 gap-px overflow-hidden rounded-card border border-line bg-line">
        {[
          ["Laporan ditandai, belum ditinjau", String(groups.length)],
          ["Diturunkan sebagai hoaks", String(takenDown ?? 0)],
          ["Akun & nomor diblokir", String(entries?.length ?? 0)],
        ].map(([k, v]) => (
          <div key={k} className="bg-panel p-[16px]">
            <dt className="text-[11px] text-muted">{k}</dt>
            <dd className="font-display text-[28px]">{v}</dd>
          </div>
        ))}
      </dl>

      <h2 className="eyebrow mt-[28px] text-[10px]">Ditandai oleh pengunjung</h2>
      {groups.length === 0 ? (
        <p className="mt-[10px] rounded-card border border-dashed border-line p-[30px] text-center text-[13px] text-muted">
          Tidak ada tanda hoaks yang menunggu.
        </p>
      ) : (
        <ul className="mt-[10px] grid gap-[12px]">
          {groups.map(({ report: r, flags: fs }) => {
            const prior = r.reporter_id ? (priorHoaxes.get(r.reporter_id) ?? 0) : 0;
            const alreadyBlocked = r.reporter_id ? blockedUsers.has(r.reporter_id) : false;
            return (
              <li key={r.id} className="grid grid-cols-[1fr_280px] gap-[18px] rounded-card border border-line bg-panel p-[16px] text-[12px]">
                <div>
                  <div className="flex items-center gap-[8px]">
                    <StatusBadge kind={r.kind} />
                    <Link href={`/kasus/${r.case_code}`} target="_blank" className="text-muted underline">#{r.case_code}</Link>
                    <span className="font-bold text-wanted">{fs.length} tanda hoaks</span>
                  </div>
                  <p className="mt-[8px] font-display text-[18px]">{r.full_name ?? "Identitas belum diketahui"}</p>
                  <p className="text-muted">
                    Pelapor {r.reporter_name} · {maskPhone(r.contact_phone)}
                    {prior > 0 && <span className="ml-[6px] text-wanted">· {prior} laporan hoaks sebelumnya</span>}
                    {alreadyBlocked && <span className="ml-[6px] text-wanted">· sudah diblokir</span>}
                  </p>
                  <ul className="mt-[10px] grid gap-[6px]">
                    {fs.map((f) => (
                      <li key={f.id} className="rounded-[6px] border border-line bg-ink-raised px-[10px] py-[8px]">
                        <span className="text-faint">{formatEventDate(f.created_at)} · </span>
                        {f.reason}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="grid content-start gap-[8px]">
                  <form action={takeDownHoax.bind(null, r.id)} className="grid gap-[8px] rounded-[6px] border border-wanted/40 p-[10px]">
                    <input name="note" maxLength={300} placeholder="Catatan (mis. foto diambil dari internet)" aria-label="Catatan penurunan" className="field h-[36px] text-[12px]" />
                    <label className="flex items-start gap-[8px] text-[11px] text-muted">
                      <input type="checkbox" name="block" defaultChecked={prior > 0} className="mt-[2px] accent-fg" />
                      Blokir akun dan nomor pelapor{prior > 0 ? " (pelanggar berulang)" : ""}
                    </label>
                    <SubmitButton pendingLabel="Menurunkan" className="btn btn-primary w-full">Turunkan sebagai hoaks</SubmitButton>
                    <p className="text-[10px] text-faint">Bounty dan komisi dikembalikan; biaya posting tidak.</p>
                  </form>
                  <form action={dismissHoaxFlags.bind(null, r.id)}>
                    <SubmitButton pendingLabel="Menyimpan" className="btn btn-ghost w-full">Abaikan tanda, laporan valid</SubmitButton>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-[28px] grid grid-cols-[1fr_300px] gap-[18px]">
        <section>
          <h2 className="eyebrow text-[10px]">Daftar blokir</h2>
          {entries?.length ? (
            <ul className="mt-[10px] divide-y divide-line rounded-card border border-line text-[12px]">
              {(entries as Entry[]).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-[12px] px-[14px] py-[10px]">
                  <span>
                    <span className="mr-[8px] rounded-badge border border-line px-[6px] py-[2px] text-[10px] text-muted">{e.kind === "user" ? "AKUN" : "NOMOR"}</span>
                    {e.kind === "phone" ? `+${e.value}` : e.label ?? e.value.slice(0, 8)}
                    <span className="ml-[8px] text-muted">{e.reason} · {formatEventDate(e.created_at)}</span>
                  </span>
                  <form action={unblock.bind(null, e.id)}>
                    <SubmitButton pendingLabel="Membuka" className="text-[11px] text-muted underline hover:text-fg">Buka blokir</SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-[10px] rounded-card border border-dashed border-line p-[20px] text-center text-[13px] text-muted">Belum ada yang diblokir.</p>
          )}
        </section>
        <form action={addPhoneBlock} className="grid h-fit gap-[8px] rounded-card border border-line p-[14px]">
          <p className="eyebrow text-[10px]">Blokir nomor manual</p>
          <input name="phone" required inputMode="tel" pattern="[0-9 +\-]{9,18}" placeholder="0812 3456 7890" aria-label="Nomor HP" className="field h-[38px] text-[12px]" />
          <input name="reason" required minLength={5} maxLength={200} placeholder="Alasan (mis. penipuan via WhatsApp)" aria-label="Alasan" className="field h-[38px] text-[12px]" />
          <SubmitButton pendingLabel="Menambahkan" className="btn btn-ghost w-full">Tambah ke daftar blokir</SubmitButton>
        </form>
      </div>
    </>
  );
}

export default function AntiHoaxPage() {
  return (
    <div>
      <p className="eyebrow text-[10px]">REUNITE / Secure Admin</p>
      <h1 className="mt-[8px] font-display text-[30px]">Anti-Hoax &amp; Blacklist</h1>
      <p className="mt-[6px] text-[13px] text-muted">Tinjau laporan yang ditandai pengunjung. Nomor yang diblokir tidak bisa membuat laporan atau mengirim petunjuk.</p>
      <Suspense fallback={<p className="mt-[20px] text-muted">Memuat…</p>}>
        <Board />
      </Suspense>
    </div>
  );
}
