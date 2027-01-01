import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env, isDev } from "./env";
import { storageHeaders } from "./supabase-key";

/** Photos live in a private bucket and are only ever served through /api/photos, which checks permission first. */
const local = path.join(process.cwd(), ".data", "photos");
const sb = () => {
  const { url, key, bucket } = env.supabase;
  if (!url || !key) { if (isDev) return null; throw new Error("Photo storage is not configured"); }
  return { object: (k: string) => `${url}/storage/v1/object/${bucket}/${k}`, headers: storageHeaders(key) };
};
const okKey = (k: string) => { if (!/^[\w-]+\/[\w-]+\.webp$/.test(k)) throw new Error("bad key"); return k; };

export async function put(k: string, data: Buffer) {
  const s = sb();
  if (!s) { const f = path.join(local, okKey(k)); await mkdir(path.dirname(f), { recursive: true }); return writeFile(f, data); }
  const r = await fetch(s.object(okKey(k)), { method: "POST", headers: { ...s.headers, "content-type": "image/webp", "x-upsert": "true" }, body: new Uint8Array(data) });
  if (!r.ok) throw new Error(`Storage upload failed: ${r.status}`);
}
export async function get(k: string): Promise<Buffer | null> {
  const s = sb();
  if (!s) return readFile(path.join(local, okKey(k))).catch(() => null);
  const r = await fetch(s.object(okKey(k)), { headers: s.headers, cache: "no-store" });
  return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
}
export async function remove(keys: string[]) {
  const s = sb();
  await Promise.allSettled(keys.map((k) => (s ? fetch(s.object(okKey(k)), { method: "DELETE", headers: s.headers }) : rm(path.join(local, okKey(k)), { force: true }))));
}

export const MAX_UPLOAD = 4 * 1024 * 1024;
export class UploadError extends Error {}
/** Decodes and re-encodes every upload. That proves it is a real image and strips location and camera data. */
export async function processImage(input: Buffer, folder: string, minSide = 300) {
  if (!input.length) throw new UploadError("Choose a photo first.");
  if (input.length > MAX_UPLOAD) throw new UploadError("That photo is over 4 MB. Choose a smaller one.");
  const head = input.subarray(0, 12);
  const real = head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) || head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    (head.toString("latin1", 0, 4) === "RIFF" && head.toString("latin1", 8, 12) === "WEBP");
  if (!real) throw new UploadError("Use a JPG, PNG or WebP photo.");
  try {
    const img = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" }).rotate();
    const m = await img.metadata();
    if (Math.min(m.width ?? 0, m.height ?? 0) < minSide) throw new UploadError(`That photo is too small. It needs to be at least ${minSide} pixels on each side.`);
    const full = await img.clone().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    const thumb = await img.clone().resize(600, 750, { fit: "cover", position: "attention" }).webp({ quality: 76 }).toBuffer();
    const id = randomUUID();
    return { key: `${folder}/${id}.webp`, thumbKey: `${folder}/${id}-t.webp`, full: full.data, thumb, width: full.info.width, height: full.info.height, bytes: full.data.length };
  } catch (e) {
    if (e instanceof UploadError) throw e;
    throw new UploadError("That file could not be read as a photo. Try a different one.");
  }
}
