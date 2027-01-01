import Link from "next/link";
import { Portrait } from "@/components/member-card";
import { Empty, PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { findMembers } from "@/lib/members";
import { requireVerified } from "@/lib/session";
export default async function Page() {
  const u = await requireVerified();
  const rows = await sql`select c.id, case when c.profile_a = ${u.profile_id} then c.profile_b else c.profile_a end as other, c.created_at, m.body, m.sender_id, m.created_at as at,
    (select count(*)::int from messages x where x.conversation_id = c.id and x.sender_id <> ${u.profile_id} and x.read_at is null) as unread
    from conversations c left join lateral (select body, sender_id, created_at from messages where conversation_id = c.id order by created_at desc limit 1) m on true
    where ${u.profile_id} in (c.profile_a, c.profile_b) order by coalesce(m.created_at, c.created_at) desc`;
  const people = new Map((await findMembers(u, { ids: rows.map((r) => r.other), anyVisibility: true })).map((c) => [c.id, c])), list = rows.filter((r) => people.has(r.other));
  return <><PageHead title="Messages" lead="Chats open once an interest is accepted. Never send money to someone you have met online." />
    {list.length ? <ul className="glass-light divide-y divide-line overflow-hidden rounded-3xl">{list.map((r) => { const c = people.get(r.other)!; return <li key={r.id}><Link href={`/dashboard/messages/${r.id}`} className="flex items-center gap-4 p-4 hover:bg-white/60"><Portrait c={{ ...c, photoNote: null }} className="size-16 shrink-0 overflow-hidden rounded-full [&_img]:mt-0 [&_img]:h-6 [&_p]:hidden" /><span className="min-w-0 flex-1"><span className="font-display text-2xl text-burgundy">{c.name}</span><span className={`block truncate ${r.unread ? "font-semibold" : "text-muted"}`}>{r.body ? `${r.sender_id === u.profile_id ? "You: " : ""}${r.body}` : "You are connected. Say hello."}</span></span><span className="shrink-0 text-right text-sm text-muted">{dateTime(r.at ?? r.created_at)}{r.unread > 0 && <span className="num ml-auto mt-1 grid size-6 place-items-center rounded-full bg-burgundy text-sm font-bold text-white">{r.unread}<span className="sr-only"> unread</span></span>}</span></Link></li>; })}</ul>
      : <Empty title="No conversations yet" action={{ href: "/dashboard/matches", label: "Find matches" }}>When you accept an interest, or someone accepts yours, your chat appears here.</Empty>}</>;
}
