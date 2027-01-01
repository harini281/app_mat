import Link from "next/link";
import { Grid, MemberCard } from "@/components/member-card";
import { Empty, PageHead } from "@/components/ui";
import { membershipOf } from "@/lib/billing";
import { sql } from "@/lib/db";
import { findMembers } from "@/lib/members";
import { requireVerified } from "@/lib/session";
export default async function Page() {
  const u = await requireVerified(), plan = await membershipOf(u.id);
  const rows = await sql`select viewer_id, max(created_at) as at from profile_views where viewed_id = ${u.profile_id} group by viewer_id order by at desc limit 60`;
  const cs = plan.see_viewers ? await findMembers(u, { ids: rows.map((r) => r.viewer_id) }) : [];
  return <><PageHead title="Who viewed my profile" lead={`${rows.length} ${rows.length === 1 ? "member has" : "members have"} looked at your profile.`} />
    {!rows.length ? <Empty title="No views yet" action={{ href: "/dashboard/profile", label: "Review my profile" }}>Views appear here once members start opening your profile.</Empty> : !plan.see_viewers ? <div className="panel p-8"><p className="max-w-xl text-lg">Premium and Elite members can see who looked. On the Free plan you see the count.</p><Link href="/dashboard/membership" className="btn btn-primary mt-5">See plans</Link></div> : cs.length ? <Grid>{cs.map((c) => <MemberCard key={c.id} c={c} />)}</Grid> : <Empty title="These members are private">Everyone who looked has since hidden their profile.</Empty>}</>;
}
