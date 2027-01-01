import Link from "next/link";
import { notFound } from "next/navigation";
import { Composer, LiveRefresh, SafetyForms } from "@/components/member-forms";
import { sql } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { findMembers } from "@/lib/members";
import { requireVerified } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await requireVerified();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [c] = await sql`select c.id, case when c.profile_a = ${u.profile_id} then c.profile_b else c.profile_a end as other from conversations c where c.id = ${id} and ${u.profile_id} in (c.profile_a, c.profile_b)`;
  const [them] = c ? await findMembers(u, { ids: [c.other], anyVisibility: true }) : [];
  if (!them) notFound();
  await sql`update messages set read_at = now() where conversation_id = ${id} and sender_id <> ${u.profile_id} and read_at is null`;
  await sql`update notifications set read_at = now() where user_id = ${u.id} and href = ${`/dashboard/messages/${id}`} and read_at is null`;
  const ms = (await sql`select id, sender_id, body, created_at, read_at from messages where conversation_id = ${id} order by created_at desc limit 200`).reverse();
  return (
    <div className="panel flex h-[calc(100svh-12rem)] min-h-96 flex-col overflow-hidden lg:h-[calc(100svh-6rem)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3"><div><Link href="/dashboard/messages" className="link text-sm">All messages</Link><h1 className="text-3xl text-burgundy"><Link href={`/dashboard/members/${them.displayId}`}>{them.name}</Link></h1></div><SafetyForms id={them.id} name={them.name} /></div>
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6" role="log" aria-label="Messages" tabIndex={0}>{!ms.length && <p className="py-16 text-center text-muted">You are connected. Say hello, and mention something from their profile.</p>}
        <ul className="space-y-3">{ms.map((m) => { const me = m.sender_id === u.profile_id; return <li key={m.id} className={`flex ${me ? "justify-end" : ""}`}><div className={`max-w-[82%] rounded-2xl px-4 py-2.5 sm:max-w-[65%] ${me ? "rounded-br-md bg-burgundy text-ivory" : "rounded-bl-md bg-ivory-deep"}`}><p className="whitespace-pre-wrap break-words"><span className="sr-only">{me ? "You" : them.name}: </span>{m.body}</p><p className={`mt-1 text-xs ${me ? "text-ivory/80" : "text-muted"}`}>{dateTime(m.created_at)}{me && m.read_at ? ", read" : ""}</p></div></li>; })}</ul><LiveRefresh count={ms.length} /></div>
      <Composer id={id} />
    </div>
  );
}
