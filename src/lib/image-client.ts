// Browser-only helpers. Phone photos are often 5-12 MB, and Vercel rejects request
// bodies over 4.5 MB, so photos are re-encoded here before the form is sent.

export const PHOTO_MAX_SIDE = 1600;
export const MAX_PDF_BYTES = 3 * 1024 * 1024;

async function loadImage(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toJpeg(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", quality),
  );
}

function renamed(name: string, suffix = "") {
  return `${name.replace(/\.[^.]+$/, "") || "foto"}${suffix}.jpg`;
}

// Scales the longest side down to maxSide and re-encodes as JPEG.
export async function shrinkImage(file: File, maxSide = PHOTO_MAX_SIDE, quality = 0.82) {
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // transparent PNG areas would otherwise turn black in JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await toJpeg(canvas, quality);
  // Keep the original if it was already smaller (a small, well-compressed JPEG).
  if (blob.size >= file.size && file.type === "image/jpeg") return file;
  return new File([blob], renamed(file.name), { type: "image/jpeg" });
}

// A copy no one can un-blur: the image is reduced to a few dozen pixels and scaled
// back up, so facial detail is gone from the file itself, not just hidden by CSS.
export async function blurredCopy(file: File, maxSide = 800) {
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const tiny = document.createElement("canvas");
  tiny.width = Math.max(1, Math.round(w / 40));
  tiny.height = Math.max(1, Math.round(h / 40));
  const t = tiny.getContext("2d")!;
  t.imageSmoothingQuality = "high";
  t.drawImage(img, 0, 0, tiny.width, tiny.height);
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const o = out.getContext("2d")!;
  o.imageSmoothingEnabled = true;
  o.imageSmoothingQuality = "high";
  o.drawImage(tiny, 0, 0, w, h);
  return new File([await toJpeg(out, 0.7)], renamed(file.name, "-blur"), { type: "image/jpeg" });
}

// Puts files back into an <input type="file"> so the form submits them.
export function setInputFiles(input: HTMLInputElement, files: File[]) {
  const dt = new DataTransfer();
  files.forEach((f) => dt.items.add(f));
  input.files = dt.files;
}
