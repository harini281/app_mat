import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { env } from "./env";

const N = 2 ** 15, R = 8, P = 1;
const derive = (pw: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) =>
    scrypt(pw.normalize("NFKC"), salt, 64, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? no(err) : ok(key))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await derive(pw, salt)).toString("base64")}`;
}
const DUMMY = `scrypt$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(64).toString("base64")}`;
/** Always does the same work, so response time does not reveal whether an account exists. */
export async function verifyPassword(pw: string, stored: string | null | undefined) {
  const [, salt, hash] = (stored || DUMMY).split("$");
  const ok = safeEqual(await derive(pw, Buffer.from(salt, "base64")), Buffer.from(hash, "base64"));
  return ok && Boolean(stored);
}
export const newToken = () => randomBytes(32).toString("base64url");
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const hmac = (v: string, key = env.authSecret) => createHmac("sha256", key).update(v).digest("hex");
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export function safeEqual(a: string | Buffer, b: string | Buffer) {
  const x = Buffer.from(a as string), y = Buffer.from(b as string);
  return x.length === y.length && timingSafeEqual(x, y);
}
