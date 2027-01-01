import "server-only";
import { cookies } from "next/headers";
import { ATTR_COOKIE, parseAttribution } from "./attribution";
import { sql } from "./db";
import { isDev } from "./env";
import { sendCode } from "./messaging";
import { allow, clientIp } from "./rate-limit";
import { hmac, newCode, safeEqual } from "./security";

export type NewAccount = { full_name: string; email: string | null; phone: string | null; whatsapp_number: string | null; password_hash: string | null; facebook_id: string | null; whatsapp_consent: boolean };

/** One transaction creates the account, its single profile and its campaign record, whichever channel it came from. */
export async function createAccount(a: NewAccount): Promise<string> {
  const src = parseAttribution((await cookies()).get(ATTR_COOKIE)?.value);
  const source = src.source === "direct" && a.facebook_id ? "facebook" : src.source;
  return sql.begin(async (tx) => {
    const [u] = await tx`insert into users (full_name, email, phone, whatsapp_number, password_hash, facebook_id, whatsapp_consent_at)
      values (${a.full_name}, ${a.email}, ${a.phone}, ${a.whatsapp_number}, ${a.password_hash}, ${a.facebook_id}, ${a.whatsapp_consent ? new Date() : null}) returning id`;
    await tx`insert into user_profiles (user_id) values (${u.id})`;
    await tx`insert into social_registrations (user_id, source, campaign, referral_id, medium, ad_content, landing_path)
      values (${u.id}, ${source}, ${src.campaign ?? null}, ${src.referral ?? null}, ${src.medium ?? null}, ${src.content ?? null}, ${src.path ?? null})`;
    return u.id as string;
  });
}

type Purpose = "phone" | "email" | "reset";
export async function issueCode(userId: string, purpose: Purpose, target: string): Promise<{ ok: boolean; message: string; devCode?: string }> {
  if (!(await allow(`otp-wait:${userId}:${purpose}`, 1, 30))) return { ok: false, message: "A code was just sent. You can ask for another in 30 seconds." };
  if (!(await allow(`otp:${target}`, 6, 3600)) || !(await allow(`otp-ip:${await clientIp()}`, 30, 3600))) return { ok: false, message: "Too many codes requested. Try again in an hour." };
  const code = newCode();
  await sql`update otp_codes set used_at = now() where user_id = ${userId} and purpose = ${purpose} and used_at is null`;
  await sql`insert into otp_codes (user_id, purpose, target, code_hash, expires_at) values (${userId}, ${purpose}, ${target}, ${hmac(`${userId}:${purpose}:${code}`)}, now() + interval '10 minutes')`;
  const r = await sendCode(purpose === "phone" ? "phone" : "email", target, code);
  if (!r.ok) { console.error("code not sent:", r.error); return { ok: false, message: "We could not send a code just now. Try again in a few minutes, or contact us." }; }
  return { ok: true, message: "We sent you a new code.", devCode: isDev ? code : undefined };
}
/** Uses up an attempt before comparing, so a code cannot be guessed by sending many requests at once. */
export async function checkCode(userId: string, purpose: Purpose, code: string): Promise<string | null> {
  const [row] = await sql`update otp_codes set attempts = attempts + 1 where id = (
      select id from otp_codes where user_id = ${userId} and purpose = ${purpose} and used_at is null and expires_at > now() order by created_at desc limit 1)
    and attempts < 5 returning id, code_hash, target`;
  if (!row || !safeEqual(row.code_hash, hmac(`${userId}:${purpose}:${code}`))) return null;
  const [used] = await sql`update otp_codes set used_at = now() where id = ${row.id} and used_at is null returning target`;
  return used?.target ?? null;
}
export const isUnique = (e: unknown, part: string) => (e as { code?: string; constraint_name?: string })?.code === "23505" && String((e as any).constraint_name).includes(part);
