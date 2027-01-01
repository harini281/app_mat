import Link from "next/link";
import { MemberCard, Grid } from "@/components/member-card";
import { Empty, Meter, Notice } from "@/components/ui";
import { membershipOf } from "@/lib/billing";
import { sql } from "@/lib/db";
import { date } from "@/lib/format";
import { recommended } from "@/lib/members";
import { requireVerified } from "@/lib/session";

const STATUS = { draft: ["Not sent yet", "Finish your profile and send it for review."], pending: ["In review", "Our team is reading it. We will let you know."], changes_requested: ["Needs a change", "See the note above, then send it again."], approved: ["Approved", "Members can find you."], rejected: ["Not approved", "See the reason above."] } as const;
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams, u = await requireVerified(), live = u.profile_status === "approved";
  const [plan, [s], recs] = await Promise.all([membershipOf(u.id), sql`select (select count(*)::int from profile_views where viewed_id = ${u.profile_id}) as views, (select count(*)::int from interests where to_profile = ${u.profile_id} and status <> 'withdrawn') as interests,
    (select searchable from user_profiles where id = ${u.profile_id}) as searchable`, live ? recommended(u) : []]);
  const stat = "text-5xl font-display num text-burgundy leading-none";
  const Tile = ({ href, title, children }: { href: string; title: string; children: React.ReactNode }) => <Link href={href} className="glass-light block min-w-0 rounded-3xl p-4 sm:p-6 transition-shadow hover:shadow-lg"><h2 className="mb-4 font-sans text-base font-semibold tracking-normal text-muted">{title}</h2>{children}</Link>;
  return (
    <>
      <h1 className="display mb-8 text-[clamp(2.7rem,6.5vw,5.5rem)] text-burgundy">Hello, {u.full_name.split(" ")[0]}</h1>
      <div className="mb-7 space-y-3">
        {q.saved && <Notice tone="good">Draft saved. Pick up where you left off whenever you like.</Notice>}{q.submitted && <Notice tone="good">Your profile is with our team. We will let you know as soon as it has been reviewed.</Notice>}
        {u.review_note && !live && u.profile_status !== "pending" && <Notice tone={u.profile_status === "rejected" ? "bad" : "warn"}><strong>A note from our team:</strong> {u.review_note}</Notice>}
        {live && !s.searchable && <Notice>Your profile is hidden from search. <Link href="/dashboard/privacy" className="link">Change this</Link></Notice>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
        <Tile href={live || u.profile_status === "pending" ? "/dashboard/profile" : "/onboarding/personal"} title="Profile completion"><p className={stat}>{u.completion}%</p><div className="mt-4"><Meter value={u.completion} label="Profile completion" /></div></Tile>
        <Tile href="/dashboard/profile" title="Verification status"><p className="font-display text-[1.7rem] leading-none sm:text-4xl text-burgundy">{STATUS[u.profile_status][0]}</p><p className="mt-3 text-muted">{STATUS[u.profile_status][1]}</p></Tile>
        <Tile href="/dashboard/membership" title="Membership"><p className="font-display text-[1.7rem] leading-none sm:text-4xl text-burgundy">{plan.name}</p><p className="mt-3 text-muted">{plan.ends_at ? `Until ${date(plan.ends_at)}` : `${plan.interests_per_month} interests a month`}</p></Tile>
        <Tile href="/dashboard/viewers" title="Profile views"><p className={stat}>{s.views}</p></Tile>
        <Tile href="/dashboard/interests/received" title="Interests received"><p className={stat}>{s.interests}</p></Tile>
        <Tile href="/dashboard/recommended" title="Recommendations"><p className={stat}>{recs.length}</p></Tile>
      </div>
      <section className="mt-14">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><h2 className="title text-burgundy">Recommended for you</h2>{recs.length > 3 && <Link href="/dashboard/recommended" className="link">See all {recs.length}</Link>}</div>
        {recs.length ? <Grid>{recs.slice(0, 3).map((c) => <MemberCard key={c.id} c={c} />)}</Grid>
          : live ? <Empty title="Nothing close enough yet" action={{ href: "/dashboard/preferences", label: "Adjust preferences" }}>We suggest members who meet at least half of what you asked for. Loosening one preference often opens up several.</Empty>
          : u.profile_status === "pending" ? <Empty title="Your matches are waiting">You can browse members as soon as your own profile is approved. That keeps everyone equally visible.</Empty>
          : <Empty title="Finish your profile to see matches" action={{ href: "/onboarding/personal", label: "Continue my profile" }}>Members can only browse once their own profile has been approved.</Empty>}
      </section>
    </>
  );
}
