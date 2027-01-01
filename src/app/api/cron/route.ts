import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { date } from "@/lib/format";
import { deliver } from "@/lib/messaging";
import { notify } from "@/lib/notify";
import { safeEqual } from "@/lib/security";
import { remove } from "@/lib/storage";

export const maxDuration = 60;
/** Daily housekeeping: renewals, expiry, message retries and erasing deleted accounts. */
export async function GET(req: Request) {
  if (!safeEqual(req.headers.get("authorization") ?? "", `Bearer ${env.cronSecret}`)) return new Response("Unauthorized", { status: 401 });
  const ending = await sql`update memberships m set reminder_sent_at = now() from membership_plans p where p.code = m.plan_code and m.status = 'active' and m.reminder_sent_at is null and m.ends_at between now() and now() + interval '7 days'
    and not exists (select 1 from memberships n where n.user_id = m.user_id and n.status = 'active' and n.ends_at > m.ends_at) returning m.user_id, p.name, m.ends_at`;
  for (const m of ending) await notify(m.user_id, { type: "membership", title: `Your ${m.name} membership ends soon`, body: `It ends on ${date(m.ends_at)}. Renew if you would like to continue.`, href: "/dashboard/membership", template: "membership_expiring", params: [m.name, date(m.ends_at)] });
  const ended = await sql`update memberships m set status = 'expired' from membership_plans p where p.code = m.plan_code and m.status = 'active' and m.ends_at <= now() returning m.user_id, p.name,
    exists (select 1 from memberships n where n.user_id = m.user_id and n.id <> m.id and n.status = 'active' and n.ends_at > now()) as covered`;
  for (const m of ended) if (!m.covered) await notify(m.user_id, { type: "membership", title: `Your ${m.name} membership has ended`, body: "You are on the Free plan. Your profile stays live.", href: "/dashboard/membership", template: "membership_expired", params: [m.name] });
  const retry = await sql`select id from outbound_messages where status in ('queued','failed') and attempts < 4 and created_at > now() - interval '2 days' order by created_at limit 100`;
  for (const m of retry) await deliver(m.id);

  const gone = await sql`select u.id, coalesce(array_agg(ph.storage_key) filter (where ph.id is not null), '{}') || coalesce(array_agg(ph.thumb_key) filter (where ph.id is not null), '{}') as keys
    from users u left join user_profiles p on p.user_id = u.id left join profile_photos ph on ph.profile_id = p.id
    where (u.status = 'deleted' and u.deleted_at < now() - interval '30 days') or (u.phone_verified_at is null and u.email_verified_at is null and u.created_at < now() - interval '48 hours') group by u.id limit 200`;
  for (const g of gone) { await remove(g.keys); await sql`delete from users where id = ${g.id}`; }
  await sql`delete from sessions where expires_at < now()`; await sql`delete from admin_sessions where expires_at < now()`;
  await sql`delete from otp_codes where created_at < now() - interval '2 days'`; await sql`delete from rate_limits where reset_at < now()`;
  await sql`update payments set status = 'cancelled' where status = 'pending' and created_at < now() - interval '3 days'`;
  return Response.json({ reminders: ending.length, expired: ended.length, retried: retry.length, erased: gone.length });
}
