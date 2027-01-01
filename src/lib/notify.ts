import "server-only";
import { after } from "next/server";
import { sql } from "./db";
import { queue } from "./messaging";
import type { TemplateName } from "./templates";

/** In-app notification, plus WhatsApp and email when a template is given. External sends run after the response. */
export async function notify(userId: string, n: { type: string; title: string; body: string; href?: string; template?: TemplateName; params?: string[] }) {
  await sql`insert into notifications (user_id, type, title, body, href) values (${userId}, ${n.type}, ${n.title}, ${n.body}, ${n.href ?? null})`;
  const t = n.template;
  if (!t) return;
  const [u] = await sql`select full_name from users where id = ${userId}`;
  const params = [String(u?.full_name ?? "").split(" ")[0] || "there", ...(n.params ?? [])];
  const send = () => queue(userId, t, params).catch((e) => console.error("notification failed", e));
  try { after(send); } catch { await send(); }
}
