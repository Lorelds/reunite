import { Suspense } from "react";
import { DomicileForm } from "./domicile-form";

export const metadata = { title: "Lengkapi Domisili — REUNITE" };

async function Form({ searchParams }: { searchParams: PageProps<"/lengkapi-domisili">["searchParams"] }) {
  const { lanjut } = await searchParams;
  return <DomicileForm next={typeof lanjut === "string" ? lanjut : "/"} />;
}

export default function CompleteDomicilePage({ searchParams }: PageProps<"/lengkapi-domisili">) {
  return (
    <div className="mx-auto max-w-[420px] px-[14px] pb-[60px] pt-[48px]">
      <p className="eyebrow text-[10px]">Satu langkah lagi</p>
      <h1 className="mt-[10px] font-display text-[28px] tracking-[-0.02em]">Di kota mana Anda tinggal?</h1>
      <p className="mt-[8px] text-[13px] leading-[1.6] text-muted">
        REUNITE menampilkan orang hilang di sekitar domisili Anda lebih dulu, karena warga terdekat paling mungkin
        melihat mereka. Anda tetap bisa melihat kasus di kota lain kapan saja.
      </p>
      <Suspense fallback={<DomicileForm next="/" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
