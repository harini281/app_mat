"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/form";
import { isUnique } from "@/lib/accounts";
import { audit } from "@/lib/audit";
import { CONTENT } from "@/lib/content";
import { sql } from "@/lib/db";
import { date } from "@/lib/format";
import { ownRecord, refreshCompletion } from "@/lib/members";
import { deliver } from "@/lib/messaging";
import { notify } from "@/lib/notify";
import { roleLabels, type Role } from "@/lib/permissions";
import { allow, clientIp, TOO_MANY } from "@/lib/rate-limit";
import { isSection, key, parseSection, SECTIONS, type Field, type Table } from "@/lib/sections";
import { hashPassword, verifyPassword } from "@/lib/security";
import { endAdminSession, requireAdmin, startAdminSession } from "@/lib/session";
import { processImage, put, remove, UploadError } from "@/lib/storage";

const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
const id = (f: FormData, k = "id") => { const v = s(f, k); return /^[0-9a-f-]{36}$/.test(v) ? v : "00000000-0000-0000-0000-000000000000"; };
const done = (message = "Saved."): FormState => { revalidatePath("/admin", "layout"); return { ok: true, message }; };

export async function adminLogin(_: FormState, f: FormData): Promise<FormState> {
  const email = s(f, "email").toLowerCase(), values = { email };
  if (!(await allow(`admin-ip:${await clientIp()}`, 15, 900)) || !(await allow(`admin:${email}`, 6, 900))) return { message: TOO_MANY, values };
  const [a] = await sql`select id, password_hash, active from admin_users where email = ${email}`;
  if (!(await verifyPassword(String(f.get("password") ?? ""), a?.password_hash)) || !a.active) { await audit({}, "admin.login_failed", "admin", null, { email }); return { message: "Those details do not match an administrator.", values }; }
  await startAdminSession(a.id); await audit({ adminId: a.id }, "admin.login", "admin", a.id);
  redirect("/admin");
}
export async function adminLogout() { await endAdminSession(); redirect("/admin/login"); }

export async function reviewProfile(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("profiles.review"), pid = id(f), d = s(f, "decision"), note = s(f, "note");
  const to = ({ approve: "approved", reject: "rejected", changes: "changes_requested" } as const)[d as "approve"];
  if (!to) return { message: "Choose a decision." };
  if (to !== "approved" && note.length < 5) return { errors: { note: "Tell the member what is wrong, so they can fix it" } };
  const r = await sql.begin(async (tx) => {
    const [p] = await tx`select p.id, p.user_id, p.status from user_profiles p join users u on u.id = p.user_id where p.id = ${pid} and p.status in ('pending','approved') and u.status = 'active' for update of p`;
    if (!p) return "This profile is not waiting for review.";
    if (to === "approved") {
      if (p.status === "approved") return "This profile is already approved.";
      const [ph] = await tx`select count(*)::int as n from profile_photos where profile_id = ${pid} and is_primary and status <> 'rejected'`;
      if (!ph.n) return "There is no acceptable profile photo. Ask the member for a new one.";
      await tx`update profile_photos set status = 'approved' where profile_id = ${pid} and status = 'pending'`;
      await tx`update user_profiles set status = 'approved', approved_at = now(), review_note = null, edited_since_review = false where id = ${pid}`;
    } else await tx`update user_profiles set status = ${to}, review_note = ${note} where id = ${pid}`;
    await tx`insert into profile_verifications (profile_id, kind, outcome, note, admin_id) values (${pid}, 'profile', ${to}, ${to === "approved" ? null : note}, ${a.id})`;
    await audit({ adminId: a.id }, `profile.${to}`, "profile", pid, { note, from: p.status }, tx);
    return { user: p.user_id as string };
  });
  if (typeof r === "string") return { message: r };
  const m = { approved: { title: "Your profile is approved", body: "Members can now find you, and you can start looking.", href: "/dashboard/recommended", template: "profile_approved" as const, params: [] },
    rejected: { title: "We could not approve your profile", body: note, href: "/onboarding/review", template: "profile_rejected" as const, params: [note] }, changes_requested: { title: "Your profile needs a small change", body: note, href: "/onboarding/review", template: "profile_changes" as const, params: [note] } }[to];
  await notify(r.user, { type: "profile", ...m });
  return done(to === "approved" ? "Profile approved." : to === "rejected" ? "Profile rejected." : "Change requested.");
}
export async function reviewPhoto(f: FormData) {
  const a = await requireAdmin("profiles.review"), ok = f.get("answer") === "approve";
  const [p] = await sql`update profile_photos set status = ${ok ? "approved" : "rejected"} where id = ${id(f)} returning id, profile_id`;
  if (!p) return;
  await sql`insert into profile_verifications (profile_id, kind, outcome, admin_id) values (${p.profile_id}, 'photo', ${ok ? "approved" : "rejected"}, ${a.id})`;
  await audit({ adminId: a.id }, ok ? "photo.approved" : "photo.rejected", "photo", p.id, { profile: p.profile_id });
  if (!ok) { const [u] = await sql`select user_id from user_profiles where id = ${p.profile_id}`; await notify(u.user_id, { type: "profile", title: "A photo was not accepted", body: "Please replace it with a clear, recent photo of yourself.", href: "/dashboard/profile/edit/photos" }); }
  revalidatePath("/admin", "layout");
}
export async function clearEdited(f: FormData) { const a = await requireAdmin("profiles.review"), pid = id(f); await sql`update user_profiles set edited_since_review = false where id = ${pid}`; await audit({ adminId: a.id }, "profile.edits_checked", "profile", pid); revalidatePath("/admin", "layout"); }
export async function setIdentity(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("profiles.review"), pid = id(f), on = f.get("outcome") === "verified", provider = s(f, "provider", 80), reference = s(f, "reference", 120);
  if (on && (!provider || !reference)) return { message: "Enter the verification provider and its reference. A phone check is not identity verification." };
  await sql`insert into profile_verifications (profile_id, kind, outcome, provider, reference, admin_id) values (${pid}, 'identity', ${on ? "verified" : "revoked"}, ${provider || null}, ${reference || null}, ${a.id})`;
  await audit({ adminId: a.id }, on ? "identity.verified" : "identity.revoked", "profile", pid, { provider, reference });
  return done(on ? "Identity marked as verified." : "Identity badge removed.");
}
export async function setUserStatus(_: FormState, f: FormData): Promise<FormState> {
  const to = s(f, "to"), a = await requireAdmin(to === "deleted" ? "users.delete" : "users.suspend"), uid = id(f), reason = s(f, "reason", 300);
  if (!["active", "suspended", "deleted"].includes(to)) return { message: "Choose an action." };
  if (to !== "active" && reason.length < 5) return { errors: { reason: "Give a reason. It is kept in the activity log" } };
  const [u] = await sql`update users set status = ${to}, status_reason = ${reason || null}, deleted_at = ${to === "deleted" ? new Date() : null} where id = ${uid} returning id`;
  if (!u) return { message: "Account not found." };
  if (to !== "active") await sql`delete from sessions where user_id = ${uid}`;
  await audit({ adminId: a.id }, `user.${to === "active" ? "reactivated" : to}`, "user", uid, { reason });
  if (to !== "deleted") await notify(uid, { type: "account", title: to === "active" ? "Your account is active again" : "Your account is suspended", body: to === "active" ? "You can log in as usual." : reason, template: "account_notice", params: [to === "active" ? "it is active again" : `it has been suspended. ${reason}`] });
  return done(to === "active" ? "Account reactivated." : to === "suspended" ? "Account suspended and logged out." : "Account deleted. Personal data is erased after 30 days.");
}
export async function adminEditSection(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("users.edit"), pid = id(f, "profile"), k = s(f, "section");
  if (!isSection(k)) return { message: "Unknown section" };
  const { data, errors, ok } = parseSection(k, f, false); if (!ok) return { errors, message: "Check the highlighted answers." };
  const reason = s(f, "reason", 300); if (reason.length < 5) return { message: "Give a reason for this change at the bottom of the form." };
  const before = await ownRecord(pid), changes: Record<string, unknown> = {}, tables = new Map<Table, Record<string, unknown>>();
  for (const x of SECTIONS[k].fields as Field[]) { tables.set(x.table, { ...tables.get(x.table), [x.name]: data[x.name] }); const was = before[key(x)] ?? null, now = data[x.name] ?? null; if (JSON.stringify(x.name === "monthly_income" && was ? Number(was) : was) !== JSON.stringify(now) && !(Array.isArray(now) && !now.length && !was)) changes[x.name] = { from: was, to: now }; }
  if (!Object.keys(changes).length) return { message: "Nothing was changed." };
  await sql.begin(async (tx) => {
    for (const [t, v] of tables) t === "user_profiles" ? await tx`update user_profiles set ${sql(v as never)} where id = ${pid}` : await tx`insert into ${sql(t)} ${sql({ profile_id: pid, ...v } as never)} on conflict (profile_id) do update set ${sql(v as never)}`;
    await audit({ adminId: a.id }, "profile.edited", "profile", pid, { section: k, reason, changes }, tx);
  });
  await refreshCompletion(pid);
  return done("Saved and logged.");
}
export async function resolveReport(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("reports.manage"), to = f.get("to") === "actioned" ? "actioned" : "dismissed", note = s(f, "note");
  await sql`update reports set status = ${to}, resolution = ${note || null}, resolved_by = ${a.id} where id = ${id(f)}`; await audit({ adminId: a.id }, `report.${to}`, "report", id(f), { note });
  return done("Report closed.");
}
export async function savePlan(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("memberships.manage"), code = s(f, "code");
  const r = z.object({ name: z.string().min(2).max(40), tagline: z.string().max(120), price: z.coerce.number().min(0).max(10_000_000), duration_days: z.coerce.number().int().min(1).max(36500), interests_per_month: z.coerce.number().int().min(1).max(10000), features: z.array(z.string()).min(1) })
    .safeParse({ name: s(f, "name"), tagline: s(f, "tagline"), price: s(f, "price"), duration_days: s(f, "duration_days"), interests_per_month: s(f, "interests_per_month"), features: s(f, "features", 2000).split("\n").map((x) => x.trim()).filter(Boolean) });
  if (!r.success) return { message: "Check the numbers and make sure there is at least one feature." };
  if (code !== "free" && r.data.price <= 0) return { message: "Paid plans need a price above zero." };
  const d = { ...r.data, price: code === "free" ? 0 : r.data.price, active: code === "free" || f.get("active") === "on" };
  await sql`update membership_plans set ${sql(d)} where code = ${code}`; await audit({ adminId: a.id }, "plan.updated", "plan", code, d);
  return done("Plan saved. Existing memberships keep the length they paid for.");
}
export async function grantMembership(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("memberships.manage"), days = Number(s(f, "days")), plan = s(f, "plan"), reason = s(f, "reason", 300), who = s(f, "member");
  if (!["premium", "elite"].includes(plan) || !Number.isInteger(days) || days < 1 || days > 730) return { message: "Choose a plan and a length from 1 to 730 days." };
  if (reason.length < 5) return { message: "Give a reason. It is kept in the activity log." };
  const [u] = await sql`select u.id from users u join user_profiles p on p.user_id = u.id where (p.display_id = ${who.toUpperCase()} or u.email = ${who}) and u.status = 'active'`; if (!u) return { message: "No active member has that ID or email." };
  const [m] = await sql`insert into memberships (user_id, plan_code, ends_at, granted_by) values (${u.id}, ${plan}, now() + make_interval(days => ${days}), ${a.id}) returning ends_at, (select name from membership_plans where code = ${plan}) as name`;
  await audit({ adminId: a.id }, "membership.granted", "user", u.id, { plan, days, reason });
  await notify(u.id, { type: "membership", title: `${m.name} membership added`, body: `Our team added this to your account. It runs until ${date(m.ends_at)}.`, href: "/dashboard/membership" });
  return done("Membership added.");
}
export async function cancelMembership(f: FormData) { const a = await requireAdmin("memberships.manage"); const [m] = await sql`update memberships set status = 'cancelled' where id = ${id(f)} and status = 'active' returning user_id`; if (m) await audit({ adminId: a.id }, "membership.cancelled", "membership", id(f), { user: m.user_id }); revalidatePath("/admin", "layout"); }
export async function retryMessage(f: FormData) { const a = await requireAdmin("messages.view"); await deliver(id(f)); await audit({ adminId: a.id }, "message.retried", "message", id(f)); revalidatePath("/admin", "layout"); }
export async function saveStory(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("content.manage"), sid = s(f, "id"), names = s(f, "names", 120), body = s(f, "body", 2000), kind = f.get("kind") === "testimonial" ? "testimonial" : "story", consent = f.get("consent") === "on", published = f.get("published") === "on";
  if (names.length < 2 || body.length < 20) return { message: "Add the names and at least a couple of sentences." };
  if (published && !consent) return { message: "You need written permission on file before publishing. Tick the permission box once you have it." };
  const row = { kind, names, place: s(f, "place", 120) || null, body, consent_on_file: consent, published };
  const [r] = sid ? await sql`update success_stories set ${sql(row)} where id = ${id(f)} returning id` : await sql`insert into success_stories ${sql(row)} returning id`;
  await audit({ adminId: a.id }, sid ? "story.updated" : "story.added", "story", r?.id, { names, published }); return done();
}
export async function deleteStory(f: FormData) { const a = await requireAdmin("content.manage"); await sql`delete from success_stories where id = ${id(f)}`; await audit({ adminId: a.id }, "story.deleted", "story", id(f)); revalidatePath("/admin", "layout"); }
export async function saveContent(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("content.manage"), errors: Record<string, string> = {};
  for (const k of Object.keys(CONTENT)) { const v = s(f, k, 600); if (k.endsWith("_url") && v && !/^https:\/\/[^\s]+$/.test(v)) errors[k] = "Start the link with https://"; }
  if (Object.keys(errors).length) return { errors, message: "Check the highlighted links.", values: Object.fromEntries(Object.keys(CONTENT).map((k) => [k, s(f, k, 600)])) };
  await sql.begin(async (tx) => { for (const k of Object.keys(CONTENT)) await tx`insert into site_content (key, value) values (${k}, ${s(f, k, 600)}) on conflict (key) do update set value = excluded.value`; });
  await audit({ adminId: a.id }, "content.updated", "content"); revalidatePath("/"); return done();
}
export async function saveHero(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("content.manage"), [old] = await sql`select value from site_content where key = 'hero_image'`;
  if (f.get("remove")) { await sql`delete from site_content where key = 'hero_image'`; if (old?.value) await remove([old.value]); return done("Photo removed."); }
  const file = f.get("photo"); if (!(file instanceof File) || !file.size) return { message: "Choose a photo first." };
  try { const img = await processImage(Buffer.from(await file.arrayBuffer()), "site", 800); await put(img.key, img.full); await sql`insert into site_content (key, value) values ('hero_image', ${img.key}) on conflict (key) do update set value = excluded.value`; if (old?.value) await remove([old.value]); }
  catch (e) { return { message: e instanceof UploadError ? e.message : "The photo could not be saved." }; }
  await audit({ adminId: a.id }, "content.hero_photo", "content"); return done("Photo published.");
}
export async function saveWeights(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("matching.manage"), rows = await sql`select criterion from match_weights`, v = rows.map((r) => [r.criterion as string, Number(s(f, r.criterion))] as const);
  if (v.some(([, n]) => !Number.isInteger(n) || n < 0 || n > 100) || v.every(([, n]) => n === 0)) return { message: "Use whole numbers from 0 to 100, with at least one above zero." };
  await sql.begin(async (tx) => { for (const [c, n] of v) await tx`update match_weights set weight = ${n} where criterion = ${c}`; }); await audit({ adminId: a.id }, "matching.weights", "matching", null, Object.fromEntries(v)); return done("Weights saved. Every match percentage now uses them.");
}
export async function addAdmin(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("admins.manage"), name = s(f, "name", 80), email = s(f, "email", 200).toLowerCase(), role = s(f, "role") as Role, pw = String(f.get("password") ?? "");
  if (name.length < 2 || !z.email().safeParse(email).success || !(role in roleLabels) || pw.length < 12) return { message: "Enter a name, a valid email, a role and a password of at least 12 characters.", values: { name, email } };
  try { const [r] = await sql`insert into admin_users (name, email, role, password_hash) values (${name}, ${email}, ${role}, ${await hashPassword(pw)}) returning id`; await audit({ adminId: a.id }, "admin.added", "admin", r.id, { email, role }); }
  catch (e) { if (isUnique(e, "email")) return { message: "That email is already an administrator." }; throw e; }
  return done("Administrator added.");
}
export async function updateAdmin(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin("admins.manage"), aid = id(f), role = s(f, "role") as Role, active = f.get("active") === "on";
  if (aid === a.id) return { message: "You cannot change your own role or access. Ask another super admin." };
  if (!(role in roleLabels)) return { message: "Choose a role." };
  await sql`update admin_users set role = ${role}, active = ${active} where id = ${aid}`; if (!active) await sql`delete from admin_sessions where admin_id = ${aid}`;
  await audit({ adminId: a.id }, "admin.updated", "admin", aid, { role, active }); return done();
}
export async function changeAdminPassword(_: FormState, f: FormData): Promise<FormState> {
  const a = await requireAdmin(), pw = String(f.get("password") ?? ""), [r] = await sql`select password_hash from admin_users where id = ${a.id}`;
  if (!(await allow(`admin-pw:${a.id}`, 8, 3600))) return { message: TOO_MANY };
  if (!(await verifyPassword(String(f.get("current_password") ?? ""), r.password_hash))) return { errors: { current_password: "That password is not right" } };
  if (pw.length < 12) return { errors: { password: "Use at least 12 characters" } };
  await sql`update admin_users set password_hash = ${await hashPassword(pw)} where id = ${a.id}`; await sql`delete from admin_sessions where admin_id = ${a.id}`; await startAdminSession(a.id); await audit({ adminId: a.id }, "admin.password_changed", "admin", a.id);
  return { ok: true, message: "Password changed." };
}
export async function handleEnquiry(f: FormData) { const a = await requireAdmin("messages.view"); await sql`update contact_messages set handled_at = case when handled_at is null then now() end where id = ${id(f)}`; await audit({ adminId: a.id }, "enquiry.handled", "enquiry", id(f)); revalidatePath("/admin", "layout"); }
