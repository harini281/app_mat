import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { refreshCompletion } from "@/lib/members";
import { allow } from "@/lib/rate-limit";
import { getUser } from "@/lib/session";
import { MAX_UPLOAD, processImage, put, remove, UploadError } from "@/lib/storage";

const MAX_PHOTOS = 8;
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
export async function POST(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail("Not allowed", 403);
  const u = await getUser();
  if (!u || !u.phone_verified_at || !u.email_verified_at) return fail("Log in and confirm your account first.", 401);
  if (!(await allow(`upload:${u.id}`, 40, 3600))) return fail("Too many uploads. Try again in an hour.", 429);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD + 50_000) return fail("That photo is over 4 MB. Choose a smaller one.", 413);
  const file = (await req.formData()).get("photo");
  if (!(file instanceof Blob)) return fail("Choose a photo first.");
  let keys: string[] = [];
  try {
    const img = await processImage(Buffer.from(await file.arrayBuffer()), u.profile_id);
    keys = [img.key, img.thumbKey];
    await Promise.all([put(img.key, img.full), put(img.thumbKey, img.thumb)]);
    const ok = await sql.begin(async (tx) => {
      await tx`select 1 from user_profiles where id = ${u.profile_id} for update`;
      const [n] = await tx`select count(*)::int as n, coalesce(bool_or(is_primary), false) as has from profile_photos where profile_id = ${u.profile_id}`;
      if (n.n >= MAX_PHOTOS) return false;
      await tx`insert into profile_photos (profile_id, storage_key, thumb_key, is_primary, width, height, bytes) values (${u.profile_id}, ${img.key}, ${img.thumbKey}, ${!n.has}, ${img.width}, ${img.height}, ${img.bytes})`;
      return true;
    });
    if (!ok) { await remove(keys); return fail(`You can add up to ${MAX_PHOTOS} photos. Remove one first.`); }
    await refreshCompletion(u.profile_id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (keys.length) await remove(keys);
    if (e instanceof UploadError) return fail(e.message);
    console.error("upload", e);
    return fail("The photo could not be saved. Try again.", 500);
  }
}
