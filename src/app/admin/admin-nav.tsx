"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "1. Antrean Moderasi" },
  { href: "/admin/anti-hoax", label: "2. Anti Hoax & Blacklist" },
  { href: "/admin/pencairan", label: "3. Pencairan Tanda Kasih" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="mt-[28px] grid gap-[4px] text-[13px]">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={path === l.href ? "page" : undefined}
          className={`rounded-[6px] px-[10px] py-[8px] ${path === l.href ? "bg-panel" : "text-muted hover:text-fg"}`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
