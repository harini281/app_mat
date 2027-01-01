import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { sql } from "./db";
import { isDev } from "./env";
import { can, type Permission, type Role } from "./permissions";
import { newToken, sha256 } from "./security";

const USER = "ev_session", ADMIN = "ev_admin";
const DAY = 86400;
const base = { httpOnly: true, secure: !isDev, path: "/" } as const;

export type User = {
  id: string; full_name: string; email: string | null; email_verified_at: Date | null; phone: string | null;
  phone_verified_at: Date | null; whatsapp_number: string | null; whatsapp_consent_at: Date | null; email_updates: boolean;
  facebook_id: string | null; has_password: boolean; created_at: Date;
  profile_id: string; display_id: string; profile_status: "draft" | "pending" | "changes_requested" | "approved" | "rejected";
  completion: number; gender: "male" | "female" | null; review_note: string | null;
};
export type Admin = { id: string; name: string; email: string; role: Role };

export async function startSession(userId: string) {
  const token = newToken();
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${sha256(token)}, ${userId}, now() + interval '30 days')`;
  await sql`update users set last_login_at = now() where id = ${userId}`;
  (await cookies()).set(USER, token, { ...base, sameSite: "lax", maxAge: 30 * DAY });
}
export async function endSession() {
  const jar = await cookies();
  const t = jar.get(USER)?.value;
  if (t) await sql`delete from sessions where token_hash = ${sha256(t)}`;
  jar.delete(USER);
}
export const getUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(USER)?.value;
  if (!t) return null;
  const [u] = await sql<User[]>`
    select u.id, u.full_name, u.email, u.email_verified_at, u.phone, u.phone_verified_at, u.whatsapp_number, u.whatsapp_consent_at,
      u.email_updates, u.facebook_id, u.password_hash is not null as has_password, u.created_at,
      p.id as profile_id, p.display_id, p.status as profile_status, p.completion, p.gender, p.review_note
    from sessions s join users u on u.id = s.user_id join user_profiles p on p.user_id = u.id
    where s.token_hash = ${sha256(t)} and s.expires_at > now() and u.status = 'active'`;
  return u ?? null;
});
export async function requireUser(next?: string) {
  const u = await getUser();
  if (!u) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return u;
}
/** Signed in with both contact details confirmed. */
export async function requireVerified() {
  const u = await requireUser();
  if (!u.phone_verified_at || !u.email_verified_at) redirect("/verify");
  return u;
}

export async function startAdminSession(adminId: string) {
  const token = newToken();
  await sql`insert into admin_sessions (token_hash, admin_id, expires_at) values (${sha256(token)}, ${adminId}, now() + interval '8 hours')`;
  await sql`update admin_users set last_login_at = now() where id = ${adminId}`;
  (await cookies()).set(ADMIN, token, { ...base, sameSite: "strict", maxAge: 8 * 3600 });
}
export async function endAdminSession() {
  const jar = await cookies();
  const t = jar.get(ADMIN)?.value;
  if (t) await sql`delete from admin_sessions where token_hash = ${sha256(t)}`;
  jar.delete(ADMIN);
}
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const t = (await cookies()).get(ADMIN)?.value;
  if (!t) return null;
  const [a] = await sql<Admin[]>`
    select a.id, a.name, a.email, a.role from admin_sessions s join admin_users a on a.id = s.admin_id
    where s.token_hash = ${sha256(t)} and s.expires_at > now() and a.active`;
  return a ?? null;
});
/** Every admin page and every admin action calls this. Hiding a link is never the only protection. */
export async function requireAdmin(permission?: Permission) {
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  if (permission && !can(a.role, permission)) redirect("/admin?denied=1");
  return a;
}
