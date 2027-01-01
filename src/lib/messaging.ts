import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import { sql } from "./db";
import { env, isDev, whatsappEnabled } from "./env";
import { site } from "./site";
import { TEMPLATES, type TemplateName } from "./templates";

type Sent = { ok: true; id?: string } | { ok: false; error: string; missing?: boolean };
const clean = (s: string) => s.replace(/[\n\t]+/g, " ").replace(/ {4,}/g, " ").trim().slice(0, 900) || "-";

async function devLog(line: string) {
  console.log(`[dev message] ${line}`);
  await mkdir(".data", { recursive: true }); await appendFile(".data/outbox.log", line + "\n");
}
async function call(url: string, init: RequestInit): Promise<{ ok: boolean; status: number; json: any }> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  return { ok: r.ok, status: r.status, json: await r.json().catch(() => ({})) };
}

export async function whatsappSend(to: string, payload: Record<string, unknown>): Promise<Sent> {
  if (!whatsappEnabled()) return { ok: false, error: "WhatsApp is not configured", missing: true };
  try {
    const r = await call(`https://graph.facebook.com/${env.graphVersion}/${env.whatsapp.phoneId}/messages`, {
      method: "POST", headers: { authorization: `Bearer ${env.whatsapp.token}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: to.replace("+", ""), ...payload }),
    });
    return r.ok ? { ok: true, id: r.json?.messages?.[0]?.id } : { ok: false, error: String(r.json?.error?.message ?? r.status).slice(0, 300) };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}
const template = (name: string, params: string[], extra: unknown[] = []) => ({
  type: "template",
  template: { name, language: { code: env.whatsapp.lang }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: clean(text) })) }, ...extra] },
});

async function emailSend(to: string, subject: string, text: string): Promise<Sent> {
  if (!env.email.key || !env.email.from) {
    if (isDev) { await devLog(`email to ${to}: ${subject} | ${text}`); return { ok: true }; }
    return { ok: false, error: "Email is not configured", missing: true };
  }
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const html = `<div style="background:#FFF9F1;padding:32px 16px;font-family:Arial,sans-serif;color:#282323"><div style="max-width:520px;margin:auto"><p style="font-family:Georgia,serif;font-size:24px;color:#641C32;margin:0 0 20px">${site.name}</p>${text.split("\n").map((l) => `<p style="font-size:16px;line-height:1.6;margin:0 0 14px">${esc(l)}</p>`).join("")}<p style="font-size:13px;color:#6b5f5f;margin-top:28px">You can change which emails you get in your account settings.</p></div></div>`;
  try {
    const r = await call("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${env.email.key}`, "content-type": "application/json" }, body: JSON.stringify({ from: env.email.from, to, subject, text, html }) });
    return r.ok ? { ok: true, id: r.json?.id } : { ok: false, error: String(r.json?.message ?? r.status).slice(0, 300) };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

/** One-time codes are sent straight away and never stored or logged outside development. */
export async function sendCode(channel: "phone" | "email", target: string, code: string): Promise<Sent> {
  if (channel === "email") return emailSend(target, `${code} is your ${site.name} code`, `Your code is ${code}.\nIt works for 10 minutes. If you did not ask for it, you can ignore this email.`);
  const s = env.sms;
  if (s.userId && s.key && s.sender) {
    try {
      const r = await call("https://app.notify.lk/api/v1/send", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ user_id: s.userId, api_key: s.key, sender_id: s.sender, to: target.replace("+", ""), message: `${code} is your ${site.name} code. It works for 10 minutes. Do not share it.` }) });
      if (r.ok && r.json?.status === "success") return { ok: true };
      if (!whatsappEnabled()) return { ok: false, error: "SMS could not be sent" };
    } catch (e) { if (!whatsappEnabled()) return { ok: false, error: (e as Error).message }; }
  }
  if (whatsappEnabled())
    return whatsappSend(target, template("verification_code", [code], [{ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] }]));
  if (isDev) { await devLog(`code for ${target}: ${code}`); return { ok: true }; }
  return { ok: false, error: "No SMS or WhatsApp provider is configured", missing: true };
}

/** Queues a template message. WhatsApp is only used when the member has opted in. */
export async function queue(userId: string, name: TemplateName, params: string[]) {
  const [u] = await sql`select email, email_verified_at, email_updates, whatsapp_number, whatsapp_consent_at from users where id = ${userId} and status <> 'deleted'`;
  if (!u) return;
  const ids: string[] = [];
  const add = async (channel: string, to: string) => {
    const [m] = await sql`insert into outbound_messages (user_id, channel, template, recipient, params) values (${userId}, ${channel}, ${name}, ${to}, ${sql.json(params)}) returning id`;
    ids.push(m.id);
  };
  if (u.whatsapp_consent_at && u.whatsapp_number) await add("whatsapp", u.whatsapp_number);
  if (u.email && (u.email_updates || TEMPLATES[name].essential)) await add("email", u.email);
  for (const id of ids) await deliver(id);
}
export async function deliver(id: string) {
  // The status change claims the message, so two workers never send it twice.
  const [m] = await sql`update outbound_messages set attempts = attempts + 1, status = 'sent', error = null where id = ${id} and status in ('queued','failed','not_configured') returning *`;
  if (!m) return;
  const t = TEMPLATES[m.template as TemplateName];
  const r = m.channel === "whatsapp" ? await whatsappSend(m.recipient, template(m.template, m.params)) : await emailSend(m.recipient, t.subject, t.text(m.params));
  if (r.ok) { if (r.id) await sql`update outbound_messages set provider_id = ${r.id} where id = ${id}`; }
  else await sql`update outbound_messages set status = ${r.missing ? "not_configured" : "failed"}, error = ${r.error} where id = ${id}`;
}
