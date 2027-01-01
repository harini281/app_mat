import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { getEnv, setEnv } from "../src/lib/env-file";
import { normalisePhone } from "../src/lib/format";
import { site } from "../src/lib/site";
import { TEMPLATES } from "../src/lib/templates";
import { ask, finish, stop } from "./prompt";

// Connects email, SMS, PayHere, WhatsApp, Facebook and the domain. Each part is optional and can be run again later.
const FILE = ".env.live", GRAPH = process.env.GRAPH_BASE || "https://graph.facebook.com/v25.0";
let text = await readFile(FILE, "utf8").catch(() => stop("run setup-live.bat first. It creates the .env.live file this tool updates."));
const has = (k: string) => getEnv(text, k);
const save = async (v: Record<string, string>) => { text = setEnv(text, v); await writeFile(FILE, text, { mode: 0o600 }); };
const call = async (url: string, init: RequestInit = {}) => { try { const r = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) }); return { ok: r.ok, status: r.status, json: (await r.json().catch(() => ({}))) as any }; } catch (e) { return { ok: false, status: 0, json: { error: { message: (e as Error).message } } as any }; } };
const why = (r: { status: number; json: any }) => r.json?.error?.message ?? r.json?.message ?? `error ${r.status}`;
const yes = async (q: string) => /^y/i.test(await ask(`${q} (y or n): `));
const part = async (title: string, set: boolean) => { console.log(`\n== ${title}${set ? " (already connected)" : ""}`); return yes(set ? "Change it?" : "Set it up now?"); };
console.log("Press n for anything you do not have yet. You can run this again at any time.");

if (await part("Website address", has("SITE_URL") !== "" && !has("SITE_URL").includes("example"))) {
  const d = (await ask("Your website address, for example rsmatrimony.lk: ")).replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
  if (/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(d)) { await save({ SITE_URL: `https://${d}` }); console.log(`Saved https://${d}`); } else console.log("That is not a website address. Skipped.");
}
if (await part("Email codes (Resend)", Boolean(has("RESEND_API_KEY")))) {
  const key = await ask("Resend API key (hidden): ", true), from = await ask("Send from, for example hello@rsmatrimony.lk: ");
  const r = await call("https://api.resend.com/domains", { headers: { authorization: `Bearer ${key}` } });
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(from)) console.log("That is not an email address. Skipped.");
  else if (r.ok || r.json?.name === "restricted_api_key") { await save({ RESEND_API_KEY: key, EMAIL_FROM: `${site.name} <${from}>` }); console.log("Email key works. Saved."); } else console.log(`Resend did not accept the key: ${why(r)}. Skipped.`);
}
if (await part("SMS codes (Notify.lk)", Boolean(has("NOTIFYLK_API_KEY")))) {
  const user = await ask("Notify.lk user ID: "), key = await ask("Notify.lk API key (hidden): ", true), sender = await ask("Approved sender ID: ");
  const r = await call(`https://app.notify.lk/api/v1/status?${new URLSearchParams({ user_id: user, api_key: key })}`);
  if (user && key && sender && r.json?.status === "success") { await save({ NOTIFYLK_USER_ID: user, NOTIFYLK_API_KEY: key, NOTIFYLK_SENDER_ID: sender }); console.log("SMS account works. Saved."); } else console.log("Notify.lk did not accept those details. Skipped.");
}
if (await part("Payments (PayHere)", Boolean(has("PAYHERE_MERCHANT_ID")))) {
  const id = await ask("Merchant ID: "), secret = await ask("Merchant secret for your domain (hidden): ", true), live = await yes("Are these from your live account? Say n for the sandbox");
  if (/^\d{5,10}$/.test(id) && secret.length >= 16) { await save({ PAYHERE_MERCHANT_ID: id, PAYHERE_MERCHANT_SECRET: secret, PAYHERE_MODE: live ? "live" : "sandbox" }); console.log(`Saved in ${live ? "live" : "sandbox"} mode. PayHere has no key check, so make one test payment on the website.`); } else console.log("Those do not look like a PayHere merchant ID and secret. Skipped.");
}
if (await part("WhatsApp", Boolean(has("WHATSAPP_ACCESS_TOKEN")))) {
  const phoneId = await ask("Phone number ID: "), waba = await ask("WhatsApp Business Account ID: "), token = await ask("Permanent access token (hidden): ", true), appId = await ask("Meta app ID: "), appSecret = await ask("Meta app secret (hidden): ", true);
  const auth = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const phone = await call(`${GRAPH}/${encodeURIComponent(phoneId)}?fields=display_phone_number,verified_name`, { headers: auth }), app = await call(`${GRAPH}/${encodeURIComponent(appId)}?fields=name`, { headers: { authorization: `Bearer ${appId}|${appSecret}` } });
  if (!phone.ok) console.log(`Meta did not accept the phone number ID or token: ${why(phone)}. Skipped.`);
  else if (!app.ok) console.log(`Meta did not accept the app ID or secret: ${why(app)}. Skipped.`);
  else {
    const number = normalisePhone(String(phone.json.display_phone_number)) ?? "", verify = has("WHATSAPP_VERIFY_TOKEN") || randomBytes(24).toString("hex");
    console.log(`Connected to ${phone.json.verified_name}, ${phone.json.display_phone_number}`);
    await save({ WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_PHONE_NUMBER_ID: phoneId, WHATSAPP_APP_SECRET: appSecret, WHATSAPP_VERIFY_TOKEN: verify, WHATSAPP_CONTACT_NUMBER: number.replace("+", ""), WHATSAPP_TEMPLATE_LANG: "en" });
    if (await yes("Create the message templates in your WhatsApp account now?")) {
      const sample: Record<string, string[]> = { profile_rejected: ["Nila", "the photo is not clear"], profile_changes: ["Nila", "add a clear photo"], membership_active: ["Nila", "Premium", "1 April 2027"], membership_expiring: ["Nila", "Premium", "1 April 2027"], membership_expired: ["Nila", "Premium"], account_notice: ["Nila", "it is active again"] };
      const all = [...Object.entries(TEMPLATES).map(([name, t]) => ({ name, language: "en", category: "UTILITY", components: [{ type: "BODY", text: t.body, example: { body_text: [sample[name] ?? ["Nila"]] } }] as unknown[] })),
        { name: "verification_code", language: "en", category: "AUTHENTICATION", components: [{ type: "BODY", add_security_recommendation: true }, { type: "FOOTER", code_expiration_minutes: 10 }, { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: "Copy code" }] }] }];
      for (const t of all) { const r = await call(`${GRAPH}/${encodeURIComponent(waba)}/message_templates`, { method: "POST", headers: auth, body: JSON.stringify(t) }); console.log(`  ${t.name}: ${r.ok ? String(r.json.status ?? "sent").toLowerCase() : /already exists/i.test(`${why(r)} ${r.json?.error?.error_user_title ?? ""} ${r.json?.error?.error_user_msg ?? ""}`) ? "already there" : `not created, ${r.json?.error?.error_user_msg ?? why(r)}`}`); }
    }
    // Meta checks the address while it is being registered, so this only works once the website is online with these settings.
    const hook = `${has("SITE_URL")}/api/webhooks/whatsapp`, probe = await fetch(`${hook}?${new URLSearchParams({ "hub.mode": "subscribe", "hub.verify_token": verify, "hub.challenge": "ready" })}`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.text()).catch(() => "");
    if (probe !== "ready") console.log("The website is not online with these settings yet. After you deploy, run this WhatsApp part again to switch on replies and delivery reports.");
    else {
      const a = await call(`${GRAPH}/${appId}/subscriptions`, { method: "POST", body: new URLSearchParams({ object: "whatsapp_business_account", callback_url: hook, verify_token: verify, fields: "messages", access_token: `${appId}|${appSecret}` }) }), b = await call(`${GRAPH}/${waba}/subscribed_apps`, { method: "POST", headers: auth });
      console.log(a.ok && b.ok ? "Replies and delivery reports are switched on." : `The webhook was not registered: ${why(a.ok ? b : a)}`);
    }
  }
}
if (await part("Facebook login", Boolean(has("FACEBOOK_APP_ID")))) {
  const id = await ask("Meta app ID: "), secret = await ask("Meta app secret (hidden): ", true), r = await call(`${GRAPH}/${encodeURIComponent(id)}?fields=name`, { headers: { authorization: `Bearer ${id}|${secret}` } });
  if (r.ok) { await save({ FACEBOOK_APP_ID: id, FACEBOOK_APP_SECRET: secret }); console.log(`Connected to the Meta app ${r.json.name}.\nIn Facebook Login settings add this redirect address:\n  ${has("SITE_URL")}/api/auth/facebook/callback`); } else console.log(`Meta did not accept those: ${why(r)}. Skipped.`);
}
console.log("\nFinished. Import .env.live into Vercel again and redeploy so the website uses the new settings.");
finish();
