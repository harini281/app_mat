import Link from "next/link";
import { notFound } from "next/navigation";
import { Portrait } from "@/components/member-card";
import { AnswerForm, WithdrawForm } from "@/components/member-forms";
import { Empty, MatchRings, PageHead } from "@/components/ui";
import { membershipOf } from "@/lib/billing";
import { sql } from "@/lib/db";
import { date } from "@/lib/format";
import { findMembers } from "@/lib/members";
import { requireVerified } from "@/lib/session";
const tags: Record<string, [string, string]> = { pending: ["tag-warn", "Waiting for a reply"], accepted: ["tag-good", "Accepted"], declined: ["", "Declined"], withdrawn: ["", "Withdrawn"] };
export default async function Page({ params }: { params: Promise<{ box: string }> }) {
  const { box } = await params; if (box !== "received" && box !== "sent") notFound();
  const u = await requireVerified(), got = box === "received";
  const rows = got ? await sql`select from_profile as other, status, message, created_at from interests where to_profile = ${u.profile_id} and status <> 'withdrawn' order by (status = 'pending') desc, created_at desc` : await sql`select to_profile as other, status, message, created_at from interests where from_profile = ${u.profile_id} order by created_at desc`;
  const people = new Map((await findMembers(u, { ids: rows.map((r) => r.other), anyVisibility: true })).map((c) => [c.id, c])), plan = got ? null : await membershipOf(u.id);
  const list = rows.filter((r) => people.has(r.other)), used = rows.filter((r) => new Date(r.created_at) >= new Date(new Date().getFullYear(), new Date().getMonth(), 1)).length;
  return (
    <>
      <PageHead title={got ? "Interests received" : "Interests sent"} lead={got ? "Accepting opens a private chat. Declining is quiet: they only see that it was closed." : `${used} of ${plan!.interests_per_month} interests used this month.`} />
      {list.length ? <ul className="space-y-4">{list.map((r) => { const c = people.get(r.other)!; return (
        <li key={r.other} className="glass-light flex flex-col gap-5 rounded-3xl p-4 sm:flex-row sm:items-center sm:p-5"><Link href={`/dashboard/members/${c.displayId}`} tabIndex={-1} aria-hidden="true" className="shrink-0"><Portrait c={c} className="h-40 w-full rounded-2xl text-xs sm:h-36 sm:w-28" /></Link>
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="text-2xl text-burgundy"><Link href={`/dashboard/members/${c.displayId}`}>{c.name}</Link></h2><span className={`tag ${tags[r.status][0]}`}>{tags[r.status][1]}</span></div><p>{[`${c.age} years`, c.occupation, c.city].filter(Boolean).join(", ")}</p>{r.message && <p className="mt-2 border-l-2 border-gold pl-3">{r.message}</p>}<p className="mt-2 text-sm text-muted">{date(r.created_at)}</p></div>
          <div className="flex flex-col items-start gap-3"><MatchRings percent={c.match.percent} size={46} />{r.status === "pending" && (got ? <AnswerForm id={c.id} small /> : <WithdrawForm id={c.id} />)}{r.status === "accepted" && <Link href="/dashboard/messages" className="btn btn-gold btn-sm">Open chat</Link>}</div></li>); })}</ul>
        : <Empty title={got ? "No interests yet" : "You have not sent any yet"} action={{ href: got ? "/dashboard/profile/edit/photos" : "/dashboard/matches", label: got ? "Improve my photos" : "Find matches" }}>{got ? "Profiles with a clear photo and a few honest sentences get more replies." : "Found someone who sounds right? Send an interest from their profile."}</Empty>}
    </>
  );
}
