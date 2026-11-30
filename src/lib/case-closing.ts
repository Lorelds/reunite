import "server-only";
import { supabaseService } from "@/lib/supabase/server";

const PUBLIC_BUCKET = "report-photos";
export const PRIVATE_PHOTO_BUCKET = "report-originals";

// Path of an object in the public bucket, taken from its public URL. Demo photos
// served from /public are not in storage and return null.
export function publicPhotoPath(url: string | null) {
  const marker = `/storage/v1/object/public/${PUBLIC_BUCKET}/`;
  const i = url?.indexOf(marker) ?? -1;
  return url && i >= 0 ? decodeURIComponent(url.slice(i + marker.length)) : null;
}

type Closable = { id: string; photo_url: string | null; photo_private_path?: string | null };

// Takes the photo off the public internet. If an original is already kept privately
// (a found person shown blurred), the public copy is simply deleted; otherwise the
// public file is moved into the private bucket so the family still has it.
async function hidePhoto(report: Closable) {
  const storage = supabaseService().storage;
  const publicPath = publicPhotoPath(report.photo_url);
  if (!publicPath) return report.photo_private_path ?? null;
  if (report.photo_private_path) {
    await storage.from(PUBLIC_BUCKET).remove([publicPath]);
    return report.photo_private_path;
  }
  const { error } = await storage.from(PUBLIC_BUCKET).move(publicPath, publicPath, { destinationBucket: PRIVATE_PHOTO_BUCKET });
  if (error) throw error;
  return publicPath;
}

export async function closeReport(report: Closable, status: "resolved" | "archived") {
  const privatePath = await hidePhoto(report);
  const now = new Date().toISOString();
  const { error } = await supabaseService()
    .from("reports")
    .update({
      status,
      photo_url: null,
      photo_private_path: privatePath,
      ...(status === "resolved" ? { resolved_at: now } : { archived_at: now }),
    })
    .eq("id", report.id);
  if (error) throw error;
}

// A moderator removes a report as a hoax: it leaves the site the same way a closed case does.
export async function takeDownAsHoax(report: Closable, reason: string) {
  const privatePath = await hidePhoto(report);
  const { error } = await supabaseService()
    .from("reports")
    .update({ status: "rejected", reject_reason: reason, taken_down_as_hoax: true, photo_url: null, photo_private_path: privatePath })
    .eq("id", report.id);
  if (error) throw error;
}

// Short-lived links so the reporter (or an admin) can still see a private photo.
export async function privatePhotoUrls(paths: (string | null)[], seconds = 600) {
  const wanted = paths.filter((p): p is string => Boolean(p));
  if (!wanted.length) return new Map<string, string>();
  const { data } = await supabaseService().storage.from(PRIVATE_PHOTO_BUCKET).createSignedUrls(wanted, seconds);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl]));
}
