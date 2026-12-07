import Link from "next/link";

export const metadata = { title: "Halaman tidak ditemukan — REUNITE" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[640px] px-[14px] py-[80px] text-center">
      <p className="eyebrow text-[10px]">404</p>
      <h1 className="mt-[10px] font-display text-[30px] tracking-[-0.02em]">Halaman tidak ditemukan.</h1>
      <p className="mt-[10px] text-[13px] text-muted">Tautannya salah, atau laporannya belum atau tidak lagi dipublikasikan.</p>
      <Link href="/" className="btn btn-ghost mt-[20px]">Kembali ke direktori</Link>
    </div>
  );
}
