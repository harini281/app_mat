"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/form";
import { checkCode, createAccount, issueCode, isUnique } from "@/lib/accounts";
import { sql } from "@/lib/db";
import { normalisePhone, safeNext } from "@/lib/format";
import { notify } from "@/lib/notify";
import { allow, clientIp, TOO_MANY } from "@/lib/rate-limit";
import { hashPassword, verifyPassword } from "@/lib/security";
import { endSession, requireUser, startSession } from "@/lib/session";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const password = z.string().min(10, "Use at least 10 characters").max(200, "Use fewer than 200 characters").refine((p) => new Set(p).size >= 5, "Use a less repetitive password");
const check = "Check the highlighted fields.";

export async function register(_: FormState, f: FormData): Promise<FormState> {
  const values = { full_name: str(f, "full_name"), email: str(f, "email").toLowerCase(), phone: str(f, "phone"), whatsapp: str(f, "whatsapp") };
  const errors: Record<string, string> = {};
  if (values.full_name.length < 2 || values.full_name.length > 100) errors.full_name = "Enter your full name";
  if (!z.email().max(200).safeParse(values.email).success) errors.email = "Enter a valid email address";
  const phone = normalisePhone(values.phone), wa = values.whatsapp ? normalisePhone(values.whatsapp) : phone;
  if (!phone) errors.phone = "Enter a mobile number, like 077 123 4567 or +44 7700 900123";
  if (!wa && phone) errors.whatsapp = "Enter a WhatsApp number, or leave this blank";
  const pw = password.safeParse(String(f.get("password") ?? ""));
  if (!pw.success) errors.password = pw.error.issues[0].message;
  if (f.get("adult") !== "on") errors.adult = "You must be 18 or older and agree to the terms to join";
  if (Object.keys(errors).length) return { errors, values, message: check };
  if (!(await allow(`register:${await clientIp()}`, 12, 3600))) return { message: TOO_MANY, values };
  let id: string;
  try {
    id = await createAccount({ full_name: values.full_name, email: values.email, phone: phone!, whatsapp_number: wa!, password_hash: await hashPassword(pw.data!), facebook_id: null, whatsapp_consent: f.get("whatsapp_consent") === "on" });
  } catch (e) {
    if (isUnique(e, "email")) return { errors: { email: "This email already has an account. Log in instead." }, values, message: check };
    if (isUnique(e, "phone")) return { errors: { phone: "This number already has an account. Log in instead." }, values, message: check };
    throw e;
  }
  await startSession(id);
  await issueCode(id, "phone", phone!);
  redirect("/verify");
}

export async function sendVerification(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser(), kind = f.get("kind") === "email" ? "email" : "phone", target = kind === "email" ? u.email : u.phone;
  if (!target) return { message: "Add it first." };
  return issueCode(u.id, kind, target);
}
export async function verifyContact(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser(), kind = f.get("kind") === "email" ? "email" : "phone";
  const target = await checkCode(u.id, kind, str(f, "code").replace(/\s/g, ""));
  if (!target) return { errors: { code: "That code is wrong or has expired. Check it, or ask for a new one." } };
  if (target.toLowerCase() !== (kind === "email" ? u.email : u.phone)?.toLowerCase()) return { errors: { code: "Ask for a new code." } };
  if (kind === "email") await sql`update users set email_verified_at = now() where id = ${u.id}`;
  else await sql`update users set phone_verified_at = now() where id = ${u.id}`;
  const done = kind === "email" ? u.phone_verified_at : u.email_verified_at;
  if (!done && kind === "phone" && u.email) await issueCode(u.id, "email", u.email);
  if (done) {
    await notify(u.id, { type: "welcome", title: "Your account is ready", body: "Finish your profile and send it to us for review.", href: "/onboarding/personal", template: "registration_confirmation" });
    redirect(u.profile_status === "draft" ? "/onboarding/personal" : "/dashboard");
  }
  redirect("/verify");
}
/** Adds or corrects a phone number or email. The new one always has to be confirmed again. */
export async function setContact(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser(), kind = f.get("kind") === "email" ? "email" : "phone", raw = str(f, kind);
  if (!(await allow(`contact-change:${u.id}`, 8, 3600))) return { message: TOO_MANY };
  const value = kind === "email" ? (z.email().max(200).safeParse(raw.toLowerCase()).data ?? null) : normalisePhone(raw);
  if (!value) return { errors: { [kind]: kind === "email" ? "Enter a valid email address" : "Enter a mobile number, like 077 123 4567" }, values: { [kind]: raw } };
  if (u.has_password && (kind === "email" ? u.email_verified_at : u.phone_verified_at)) {
    const [row] = await sql`select password_hash from users where id = ${u.id}`;
    if (!(await verifyPassword(String(f.get("current_password") ?? ""), row.password_hash))) return { errors: { current_password: "That password is not right" }, values: { [kind]: raw } };
  }
  try {
    if (kind === "email") await sql`update users set email = ${value}, email_verified_at = null where id = ${u.id}`;
    else await sql`update users set phone = ${value}, phone_verified_at = null, whatsapp_number = coalesce(nullif(whatsapp_number, phone), ${value}),
      whatsapp_consent_at = case when ${f.get("whatsapp_consent") === "on"} then now() else whatsapp_consent_at end where id = ${u.id}`;
  } catch (e) {
    if (isUnique(e, kind)) return { errors: { [kind]: `This ${kind === "email" ? "email" : "number"} belongs to another account` }, values: { [kind]: raw } };
    throw e;
  }
  await issueCode(u.id, kind, value);
  redirect("/verify");
}

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const who = str(f, "identifier").toLowerCase(), values = { identifier: who };
  if (!(await allow(`login-ip:${await clientIp()}`, 30, 900)) || !(await allow(`login:${who}`, 8, 900))) return { message: TOO_MANY, values };
  const phone = normalisePhone(who);
  const [u] = await sql`select id, password_hash, status from users where email = ${who} or phone = ${phone} limit 1`;
  const ok = await verifyPassword(String(f.get("password") ?? ""), u?.password_hash);
  if (!ok) return { message: "Those details do not match an account. Check them and try again.", values };
  if (u.status === "suspended") return { message: "This account is suspended. Contact us if you think that is a mistake.", values };
  if (u.status === "deleted") return { message: "This account is being deleted. Contact us within 30 days if you want to keep it.", values };
  await startSession(u.id);
  redirect(safeNext(f.get("next")));
}
export async function logout() { await endSession(); redirect("/"); }

export async function requestReset(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email").toLowerCase();
  if (!z.email().safeParse(email).success) return { errors: { email: "Enter a valid email address" }, values: { email } };
  if (!(await allow(`reset-ip:${await clientIp()}`, 10, 3600))) return { message: TOO_MANY };
  const [u] = await sql`select id from users where email = ${email} and email_verified_at is not null and status = 'active'`;
  const r = u ? await issueCode(u.id, "reset", email) : null;
  return { ok: true, message: "If that email has an account, a code is on its way.", values: { email }, devCode: r?.devCode };
}
export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email").toLowerCase(), values = { email };
  if (!(await allow(`reset-try:${email}`, 10, 3600))) return { message: TOO_MANY, values };
  const pw = password.safeParse(String(f.get("password") ?? ""));
  if (!pw.success) return { errors: { password: pw.error.issues[0].message }, values };
  const [u] = await sql`select id from users where email = ${email} and status = 'active'`;
  if (!u || !(await checkCode(u.id, "reset", str(f, "code").replace(/\s/g, "")))) return { errors: { code: "That code is wrong or has expired" }, values };
  await sql`update users set password_hash = ${await hashPassword(pw.data)} where id = ${u.id}`;
  await sql`delete from sessions where user_id = ${u.id}`;
  await startSession(u.id);
  redirect("/dashboard");
}
export async function changePassword(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser();
  if (!(await allow(`pw:${u.id}`, 8, 3600))) return { message: TOO_MANY };
  const [row] = await sql`select password_hash from users where id = ${u.id}`;
  if (row.password_hash && !(await verifyPassword(String(f.get("current_password") ?? ""), row.password_hash))) return { errors: { current_password: "That password is not right" } };
  const pw = password.safeParse(String(f.get("password") ?? ""));
  if (!pw.success) return { errors: { password: pw.error.issues[0].message } };
  await sql`update users set password_hash = ${await hashPassword(pw.data)} where id = ${u.id}`;
  await sql`delete from sessions where user_id = ${u.id}`;
  await startSession(u.id);
  return { ok: true, message: "Password changed. Other devices have been logged out." };
}
