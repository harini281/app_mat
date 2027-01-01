import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { whatsappSend } from "@/lib/messaging";
import { allow } from "@/lib/rate-limit";
import { hmac, safeEqual } from "@/lib/security";
import { site } from "@/lib/site";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, t = env.whatsapp.verifyToken;
  return t && q.get("hub.mode") === "subscribe" && safeEqual(q.get("hub.verify_token") ?? "", t) ? new Response(q.get("hub.challenge") ?? "") : new Response("Forbidden", { status: 403 });
}
const order = ["queued", "sent", "delivered", "read"];
export async function POST(req: Request) {
  const raw = await req.text(), secret = env.whatsapp.appSecret;
  if (!secret || !safeEqual(req.headers.get("x-hub-signature-256") ?? "", `sha256=${hmac(raw, secret)}`)) return new Response("Invalid signature", { status: 401 });
  let body: any; try { body = JSON.parse(raw); } catch { return new Response("Bad request", { status: 400 }); }
  for (const ch of (body.entry ?? []).flatMap((e: any) => e.changes ?? [])) {
    for (const s of ch.value?.statuses ?? []) {
      if (s.status === "failed") await sql`update outbound_messages set status = 'failed', error = ${String(s.errors?.[0]?.title ?? "Delivery failed").slice(0, 300)} where provider_id = ${s.id}`;
      else if (order.includes(s.status)) await sql`update outbound_messages set status = ${s.status} where provider_id = ${s.id} and status in ${sql(order.slice(0, Math.max(1, order.indexOf(s.status))))}`;
    }
    for (const m of ch.value?.messages ?? []) {
      const from = `+${String(m.from).replace(/\D/g, "")}`, text = String(m.text?.body ?? "").trim();
      const reply = (t: string) => whatsappSend(from, { type: "text", text: { body: t } });
      if (/^(stop|unsubscribe)$/i.test(text)) { await sql`update users set whatsapp_consent_at = null where whatsapp_number = ${from}`; await reply("You will not get any more updates from us here. You can turn them back on in your account settings."); continue; }
      const [known] = await sql`select 1 from users where whatsapp_number = ${from} or phone = ${from}`;
      if (!known && (await allow(`wa-hello:${from}`, 1, 86400))) await reply(`Thank you for contacting ${site.name}. You can create your profile here: ${env.siteUrl}/join/whatsapp?c=whatsapp-chat\nIt takes about ten minutes. Reply here if you get stuck and a person will help you.`);
    }
  }
  return new Response("OK");
}
