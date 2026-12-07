"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { CITY_CENTERS } from "@/lib/report-schema";

// A small OpenStreetMap tile map for dropping one pin. Drag to pan, tap to place the
// pin, +/- to zoom. No map library: the tiles are plain <img> elements positioned
// with Web Mercator math, which is all a single pin needs.

const TILE = 256;
const MIN_ZOOM = 5;
const MAX_ZOOM = 18;
const HEIGHT = 280;

type LatLng = { lat: number; lng: number };

function toWorld({ lat, lng }: LatLng, z: number) {
  const scale = TILE * 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale };
}

function toLatLng(x: number, y: number, z: number): LatLng {
  const scale = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: (x / scale) * 360 - 180 };
}

const fixed = (v: number) => v.toFixed(6);

export function PinPicker({ cityFieldId }: { cityFieldId: string }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const [width, setWidth] = useState(600);
  const [zoom, setZoom] = useState(13);
  const [center, setCenter] = useState<LatLng>({ lat: CITY_CENTERS.Surabaya[0], lng: CITY_CENTERS.Surabaya[1] });
  const [pin, setPin] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Follow the city field until a pin is placed.
  const pinned = pin !== null;
  useEffect(() => {
    const select = document.getElementById(cityFieldId) as HTMLSelectElement | null;
    if (!select) return;
    const follow = () => {
      const c = CITY_CENTERS[select.value as keyof typeof CITY_CENTERS];
      if (c && !pinned) {
        setCenter({ lat: c[0], lng: c[1] });
        setZoom(13);
      }
    };
    follow();
    select.addEventListener("change", follow);
    return () => select.removeEventListener("change", follow);
  }, [cityFieldId, pinned]);

  const c = toWorld(center, zoom);
  const x0 = c.x - width / 2;
  const y0 = c.y - HEIGHT / 2;
  const count = 2 ** zoom;
  const tiles: { key: string; src: string; left: number; top: number }[] = [];
  for (let tx = Math.floor(x0 / TILE); tx <= Math.floor((x0 + width) / TILE); tx++) {
    for (let ty = Math.floor(y0 / TILE); ty <= Math.floor((y0 + HEIGHT) / TILE); ty++) {
      if (ty < 0 || ty >= count) continue;
      const wx = ((tx % count) + count) % count;
      tiles.push({ key: `${zoom}/${tx}/${ty}`, src: `https://tile.openstreetmap.org/${zoom}/${wx}/${ty}.png`, left: tx * TILE - x0, top: ty * TILE - y0 });
    }
  }
  const p = pin ? toWorld(pin, zoom) : null;

  function down(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, moved: false };
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    setCenter(toLatLng(d.cx - dx, d.cy - dy, zoom));
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setPin(toLatLng(x0 + e.clientX - rect.left, y0 + e.clientY - rect.top, zoom));
    setNote(null);
  }

  function locate() {
    if (!navigator.geolocation) return setNote("Browser ini tidak mendukung lokasi.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPin(here);
        setCenter(here);
        setZoom(16);
        setLocating(false);
        setNote(null);
      },
      () => {
        setLocating(false);
        setNote("Lokasi tidak bisa dibaca. Ketuk peta untuk memasang pin.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="grid gap-[8px] sm:col-span-2">
      <span className="text-[11px] font-bold tracking-[0.08em] text-muted">TITIK DI PETA (OPSIONAL)</span>
      <div
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => (drag.current = null)}
        role="application"
        aria-label="Peta. Geser untuk berpindah, ketuk untuk memasang pin."
        className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-card border border-line bg-ink-raised"
        style={{ height: HEIGHT }}
      >
        <div className="absolute inset-0 [filter:invert(0.9)_hue-rotate(180deg)_saturate(0.6)]">
          {tiles.map((t) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={t.key} src={t.src} alt="" draggable={false} width={TILE} height={TILE} className="absolute max-w-none" style={{ left: t.left, top: t.top }} />
          ))}
        </div>
        {p && (
          <span aria-hidden className="pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={{ left: p.x - x0, top: p.y - y0 }}>
            <svg width="26" height="34" viewBox="0 0 26 34">
              <path d="M13 33s11-11.6 11-20A11 11 0 0 0 2 13c0 8.4 11 20 11 20z" fill="#f43f5e" stroke="#09090b" strokeWidth="2" />
              <circle cx="13" cy="13" r="4" fill="#09090b" />
            </svg>
          </span>
        )}
        <div className="absolute right-[10px] top-[10px] grid overflow-hidden rounded-[6px] border border-line bg-ink">
          <button type="button" aria-label="Perbesar" onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))} className="size-[32px] text-[16px] hover:bg-panel">+</button>
          <button type="button" aria-label="Perkecil" onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))} className="size-[32px] border-t border-line text-[16px] hover:bg-panel">−</button>
        </div>
        <span className="pointer-events-none absolute bottom-0 right-0 bg-ink/80 px-[6px] py-[2px] text-[10px] text-muted">© OpenStreetMap</span>
      </div>
      <div className="flex flex-wrap items-center gap-[10px] text-[12px]">
        <button type="button" onClick={locate} disabled={locating} className="btn btn-ghost min-h-[34px] text-[12px]">
          {locating ? "Mencari lokasi…" : "Gunakan lokasi saya"}
        </button>
        {pin ? (
          <>
            <span className="text-muted">Pin: {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</span>
            <button type="button" onClick={() => setPin(null)} className="text-muted underline hover:text-fg">Hapus pin</button>
          </>
        ) : (
          <span className="text-faint">{note ?? "Ketuk peta di titik terakhir terlihat untuk lokasi yang lebih tepat."}</span>
        )}
      </div>
      <input type="hidden" name="lat" value={pin ? fixed(pin.lat) : ""} />
      <input type="hidden" name="lng" value={pin ? fixed(pin.lng) : ""} />
    </div>
  );
}
