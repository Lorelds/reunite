import Link from "next/link";

export const metadata = { title: "Panduan & Darurat — REUNITE" };

const HOTLINES = [
  { number: "110", name: "Polisi", note: "Lapor orang hilang, ancaman, atau tindak kejahatan." },
  { number: "112", name: "Panggilan Darurat", note: "Nomor darurat terpadu. Bisa dari HP tanpa pulsa." },
  { number: "119", name: "Ambulans / PSC", note: "Orang ditemukan terluka atau butuh pertolongan medis." },
  { number: "115", name: "Basarnas", note: "Hilang di gunung, laut, sungai, atau saat bencana." },
  { number: "129", name: "SAPA KemenPPPA", note: "Anak atau perempuan hilang, dugaan kekerasan atau perdagangan orang." },
  { number: "113", name: "Pemadam Kebakaran", note: "Kebakaran dan penyelamatan di lokasi berbahaya." },
];

const STEPS = [
  {
    when: "Jam pertama",
    title: "Hubungi orang terakhir yang bersamanya",
    body: "Teman, sekolah, kantor, ojek langganan, tetangga. Tanyakan jam dan tempat terakhir mereka melihatnya, lalu catat semuanya.",
  },
  {
    when: "Jam pertama",
    title: "Datangi tempat yang biasa ia kunjungi",
    body: "Telepon rumah sakit dan puskesmas terdekat. Minta satu orang tetap di rumah, kalau-kalau ia pulang sendiri.",
  },
  {
    when: "Secepatnya",
    title: "Lapor ke polisi. Tidak perlu menunggu 1×24 jam",
    body: "Datang ke SPKT polsek atau polres terdekat. Bawa foto terbaru, KTP/KK pelapor, dan ciri fisik. Minta Surat Tanda Penerimaan Laporan.",
  },
  {
    when: "Setelah lapor polisi",
    title: "Buat laporan di REUNITE",
    body: "Unggah foto yang jelas dan isi kronologi. Tim kami memverifikasi identitas pelapor sebelum laporan tampil di direktori publik.",
  },
  {
    when: "Hari pertama",
    title: "Sebarkan tautan kasus, bukan nomor HP pribadi",
    body: "Bagikan halaman kasus ke grup keluarga, RT/RW, dan media sosial. Petunjuk masuk ke Kotak Masuk Anda, jadi nomor Anda tidak tersebar.",
  },
  {
    when: "Selama pencarian",
    title: "Periksa setiap petunjuk sebelum bertindak",
    body: "Jangan mendatangi lokasi berbahaya sendirian. Teruskan petunjuk yang meyakinkan ke penyidik yang menangani laporan Anda.",
  },
];

const CHECKLIST = [
  "Foto terbaru, wajah terlihat jelas (bukan foto beramai-ramai)",
  "Nama lengkap, usia, tinggi dan berat badan",
  "Pakaian dan barang yang dibawa terakhir kali",
  "Ciri khusus: tahi lalat, bekas luka, kacamata, cara berjalan",
  "Tempat dan jam terakhir terlihat, serta dengan siapa",
  "Kondisi kesehatan dan obat rutin, jika ada",
  "Nomor HP dan akun media sosialnya",
];

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-[1200px] px-[14px] pb-[60px] pt-[32px] desk:px-[34px] desk:pt-[42px]">
      <header className="border-b border-line pb-[28px]">
        <p className="eyebrow">Panduan & Darurat</p>
        <h1 className="mt-[8px] max-w-[720px] font-display text-[32px] leading-[1.1] tracking-[-0.04em] desk:text-[44px]">
          24 jam pertama sangat menentukan.
        </h1>
        <p className="mt-[10px] max-w-[620px] text-[13px] leading-[1.6] text-muted">
          Jika seseorang dalam bahaya saat ini, telepon <a href="tel:112" className="font-bold text-fg underline underline-offset-2">112</a> sekarang.
          Laporan orang hilang ke polisi boleh dibuat kapan saja. Anda tidak perlu menunggu satu hari.
        </p>
      </header>

      <section aria-labelledby="hotline" className="mt-[28px]">
        <h2 id="hotline" className="eyebrow text-[10px]">Nomor darurat nasional</h2>
        <ul className="mt-[12px] grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 desk:grid-cols-3">
          {HOTLINES.map((h) => (
            <li key={h.number} className="bg-panel">
              <a href={`tel:${h.number}`} className="flex h-full gap-[16px] p-[16px] hover:bg-ink-raised">
                <span className="font-display text-[34px] font-bold leading-none tracking-[-0.03em]">{h.number}</span>
                <span>
                  <span className="block text-[13px] font-bold">{h.name}</span>
                  <span className="mt-[2px] block text-[12px] leading-[1.5] text-muted">{h.note}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-[36px] grid gap-[32px] desk:grid-cols-[1fr_380px] desk:gap-[42px]">
        <section aria-labelledby="langkah">
          <h2 id="langkah" className="font-display text-[22px] tracking-[-0.01em]">Langkah saat keluarga hilang</h2>
          <ol className="mt-[16px] grid gap-[10px]">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[34px_1fr] gap-[14px] rounded-card border border-line bg-panel p-[16px]">
                <span className="grid size-[28px] place-items-center rounded-full border border-line-strong text-[12px] font-bold">{i + 1}</span>
                <div>
                  <p className="text-[10px] font-bold tracking-[0.08em] text-muted">{s.when.toUpperCase()}</p>
                  <h3 className="mt-[4px] text-[14px] font-bold">{s.title}</h3>
                  <p className="mt-[4px] text-[13px] leading-[1.6] text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/laporan/baru" className="btn btn-primary mt-[16px]">+ Buat Laporan Orang Hilang</Link>
        </section>

        <aside className="grid h-fit gap-[16px]">
          <section aria-labelledby="siapkan" className="rounded-card border border-line p-[18px]">
            <h2 id="siapkan" className="eyebrow text-[10px]">Siapkan data ini</h2>
            <ul className="mt-[12px] grid gap-[8px] text-[13px]">
              {CHECKLIST.map((c) => (
                <li key={c} className="flex gap-[10px]">
                  <span aria-hidden className="mt-[7px] size-[5px] shrink-0 rounded-full bg-muted" />
                  {c}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="penipuan" className="rounded-card border border-wanted/50 bg-wanted/5 p-[18px]">
            <h2 id="penipuan" className="text-[10px] font-bold tracking-[0.12em] text-wanted">WASPADA PENIPUAN</h2>
            <p className="mt-[10px] text-[13px] leading-[1.6]">
              Keluarga yang panik sering jadi sasaran. Jangan mentransfer uang kepada orang yang mengaku menemukan atau menahan
              anggota keluarga Anda. Tanda kasih di REUNITE hanya diserahkan lewat platform, setelah Anda sendiri mengonfirmasi
              bahwa orangnya sudah kembali.
            </p>
            <p className="mt-[8px] text-[12px] text-muted">Melihat laporan palsu? Tekan &ldquo;Laporkan hoaks&rdquo; di halaman kasus.</p>
          </section>

          <section aria-labelledby="menemukan" className="rounded-card border border-line bg-panel p-[18px]">
            <h2 id="menemukan" className="eyebrow text-[10px]">Menemukan orang yang tampak tersesat?</h2>
            <p className="mt-[10px] text-[13px] leading-[1.6] text-muted">
              Temani di tempat yang aman dan ramai. Hubungi 110 atau antar ke posko atau polsek terdekat. Jika ia butuh
              pertolongan medis, telepon 119. Setelah itu buat laporan &ldquo;Ditemukan&rdquo;. Wajahnya disamarkan di halaman
              publik sampai keluarga menemukannya.
            </p>
            <Link href="/laporan/baru/ditemukan" className="btn btn-ghost mt-[12px] w-full">Laporkan Orang Ditemukan</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
