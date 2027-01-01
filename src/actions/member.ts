"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form";
import { audit } from "@/lib/audit";
import { membershipOf } from "@/lib/billing";
import { sql } from "@/lib/db";
import { findMembers } from "@/lib/members";
import { notify } from "@/lib/notify";
import { paymentsAvailable } from "@/lib/payhere";
import { allow, TOO_MANY } from "@/lib/rate-limit";
import { verifyPassword } from "@/lib/security";
import { endSession, requireVerified, type User } from "@/lib/session";

const uuid = (v: unknown) => (/^[0-9a-f-]{36}$/.test(String(v)) ? String(v) : "00000000-0000-0000-0000-000000000000");
async function approved() { const u = await requireVerified(); if (u.profile_status !== "approved") redirect("/dashboard"); return u; }
/** Confirms the target is someone this member is allowed to see before doing anything to them. */
const reach = async (u: User, id: string) => (await findMembers(u, { ids: [id], anyVisibility: true }))[0];
const refresh = () => revalidatePath("/dashboard", "layout");
const owner = async (profileId: string) => (await sql`select user_id from user_profiles where id = ${profileId}`)[0]?.user_id as string;

export async function toggleShortlist(f: FormData) {
  const u = await approved(), id = uuid(f.get("id"));
  const gone = await sql`delete from shortlisted_profiles where profile_id = ${u.profile_id} and target_id = ${id} returning 1`;
  if (!gone.length && (await reach(u, id))) await sql`insert into shortlisted_profiles (profile_id, target_id) values (${u.profile_id}, ${id}) on conflict do nothing`;
  refresh();
}
export async function expressInterest(_: FormState, f: FormData): Promise<FormState> {
  const u = await approved(), id = uuid(f.get("id")), message = String(f.get("message") ?? "").trim().slice(0, 300) || null;
  const them = await reach(u, id);
  if (!them) return { message: "This member is no longer available." };
  if (them.received === "pending") return { message: "They already sent you an interest. Accept it from Interests received." };
  const plan = await membershipOf(u.id);
  const r = await sql.begin(async (tx) => {
    await tx`select 1 from user_profiles where id = ${u.profile_id} for update`; // one at a time per member, so limits hold
    const [c] = await tx`select count(*)::int as n from interests where from_profile = ${u.profile_id} and created_at >= date_trunc('month', now())`;
    if (c.n >= plan.interests_per_month) return "limit";
    const done = await tx`insert into interests (from_profile, to_profile, message) values (${u.profile_id}, ${id}, ${message})
      on conflict (from_profile, to_profile) do update set status = 'pending', message = excluded.message, responded_at = null where interests.status = 'withdrawn' returning id`;
    return done.length ? "sent" : "already";
  });
  if (r === "limit") return { message: `You have used all ${plan.interests_per_month} interests for this month on the ${plan.name} plan.` };
  if (r === "already") return { message: "You have already sent an interest to this member." };
  await notify(await owner(id), { type: "interest", title: "Someone is interested in you", body: "Open your received interests to read their profile and reply.", href: "/dashboard/interests/received", template: "interest_received" });
  refresh();
  return { ok: true, message: "Interest sent." };
}
export async function respondInterest(f: FormData) {
  const u = await approved(), from = uuid(f.get("id")), yes = f.get("answer") === "accept";
  if (yes && !(await reach(u, from))) return;
  const done = await sql.begin(async (tx) => {
    const [i] = await tx`update interests set status = ${yes ? "accepted" : "declined"}, responded_at = now() where from_profile = ${from} and to_profile = ${u.profile_id} and status = 'pending' returning id`;
    if (!i) return false;
    if (yes) { const [a, b] = [from, u.profile_id].sort(); await tx`insert into conversations (interest_id, profile_a, profile_b) values (${i.id}, ${a}, ${b}) on conflict do nothing`; }
    return true;
  });
  if (done && yes) await notify(await owner(from), { type: "interest", title: "Your interest was accepted", body: "You can now chat with each other.", href: "/dashboard/messages", template: "interest_accepted" });
  refresh();
}
export async function withdrawInterest(f: FormData) {
  const u = await approved();
  await sql`update interests set status = 'withdrawn' where from_profile = ${u.profile_id} and to_profile = ${uuid(f.get("id"))} and status = 'pending'`;
  refresh();
}
export async function blockMember(f: FormData) {
  const u = await approved(), id = uuid(f.get("id"));
  const [ok] = await sql`select 1 from user_profiles where id = ${id} and id <> ${u.profile_id}`;
  if (!ok) return;
  await sql.begin(async (tx) => {
    await tx`insert into blocked_users (blocker_id, blocked_id) values (${u.profile_id}, ${id}) on conflict do nothing`;
    await tx`delete from shortlisted_profiles where (profile_id = ${u.profile_id} and target_id = ${id}) or (profile_id = ${id} and target_id = ${u.profile_id})`;
    await tx`update interests set status = 'withdrawn' where from_profile = ${u.profile_id} and to_profile = ${id} and status = 'pending'`;
  });
  refresh(); redirect("/dashboard/privacy?blocked=1");
}
export async function unblockMember(f: FormData) { const u = await requireVerified(); await sql`delete from blocked_users where blocker_id = ${u.profile_id} and blocked_id = ${uuid(f.get("id"))}`; refresh(); }
export async function reportMember(_: FormState, f: FormData): Promise<FormState> {
  const u = await approved(), id = uuid(f.get("id")), reason = String(f.get("reason") ?? "").slice(0, 80);
  if (!reason) return { message: "Choose a reason." };
  if (!(await allow(`report:${u.id}`, 10, 86400))) return { message: TOO_MANY };
  const [ok] = await sql`select 1 from user_profiles where id = ${id} and id <> ${u.profile_id}`;
  if (!ok) return { message: "This member is no longer available." };
  await sql`insert into reports (reporter_id, reported_id, reason, details) values (${u.profile_id}, ${id}, ${reason}, ${String(f.get("details") ?? "").trim().slice(0, 1000) || null})`;
  return { ok: true, message: "Thank you. Our team will look into it. They will not be told who reported them." };
}
/** Returns the conversation only if the member belongs to it and neither side has blocked the other. */
async function conversation(u: User, id: string) {
  const [c] = await sql`select c.id, case when c.profile_a = ${u.profile_id} then c.profile_b else c.profile_a end as other from conversations c join interests i on i.id = c.interest_id
    where c.id = ${id} and ${u.profile_id} in (c.profile_a, c.profile_b) and i.status = 'accepted'`;
  return c && (await reach(u, c.other)) ? c : null;
}
export async function sendMessage(_: FormState, f: FormData): Promise<FormState> {
  const u = await approved(), body = String(f.get("body") ?? "").trim();
  if (!body) return { message: "Write a message first." };
  if (body.length > 2000) return { message: "Keep messages under 2,000 characters." };
  if (!(await allow(`msg:${u.id}`, 30, 60))) return { message: TOO_MANY };
  const c = await conversation(u, uuid(f.get("id")));
  if (!c) return { message: "This conversation is closed." };
  await sql.begin(async (tx) => { await tx`insert into messages (conversation_id, sender_id, body) values (${c.id}, ${u.profile_id}, ${body})`; await tx`update conversations set last_message_at = now() where id = ${c.id}`; });
  const to = await owner(c.other);
  const [recent] = await sql`select 1 from notifications where user_id = ${to} and type = 'message' and href = ${`/dashboard/messages/${c.id}`} and read_at is null`;
  if (!recent) await notify(to, { type: "message", title: "You have a new message", body: "Open the conversation to read it.", href: `/dashboard/messages/${c.id}` });
  revalidatePath(`/dashboard/messages/${c.id}`);
  return { ok: true };
}
export async function readNotifications() { const u = await requireVerified(); await sql`update notifications set read_at = now() where user_id = ${u.id} and read_at is null`; refresh(); }

export async function startCheckout(f: FormData) {
  const u = await requireVerified();
  if (!paymentsAvailable()) redirect("/dashboard/membership?unavailable=1");
  if (!(await allow(`checkout:${u.id}`, 15, 3600))) redirect("/dashboard/membership?slow=1");
  // Price and length always come from the database, never from the form.
  const [p] = await sql`insert into payments (user_id, plan_code, plan_name, duration_days, billed_name, billed_email, amount, currency)
    select ${u.id}, code, name, duration_days, ${u.full_name}, ${u.email}, price, currency from membership_plans where code = ${String(f.get("plan"))} and active and price > 0 returning order_ref`;
  redirect(p ? `/dashboard/checkout/${p.order_ref}` : "/dashboard/membership");
}
export async function saveAccount(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireVerified(), name = String(f.get("full_name") ?? "").trim();
  if (name.length < 2 || name.length > 100) return { errors: { full_name: "Enter your full name" } };
  const wa = f.get("whatsapp_consent") === "on";
  await sql`update users set full_name = ${name}, email_updates = ${f.get("email_updates") === "on"}, whatsapp_consent_at = case when ${wa} then coalesce(whatsapp_consent_at, now()) else null end where id = ${u.id}`;
  if (name !== u.full_name && u.profile_status === "approved") await sql`update user_profiles set edited_since_review = true where id = ${u.profile_id}`;
  refresh();
  return { ok: true, message: "Saved." };
}
export async function deleteAccount(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireVerified();
  if (f.get("confirm") !== "on") return { message: "Tick the box to confirm." };
  if (u.has_password) { const [r] = await sql`select password_hash from users where id = ${u.id}`; if (!(await allow(`del:${u.id}`, 8, 3600)) || !(await verifyPassword(String(f.get("current_password") ?? ""), r.password_hash))) return { errors: { current_password: "That password is not right" } }; }
  await sql`update users set status = 'deleted', deleted_at = now(), status_reason = 'Deleted by member' where id = ${u.id}`;
  await sql`delete from sessions where user_id = ${u.id}`;
  await audit({ userId: u.id }, "account.delete_requested", "user", u.id);
  await endSession();
  redirect("/?goodbye=1");
}
