import { Grid, MemberCard } from "@/components/member-card";
import { Empty, PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { findMembers } from "@/lib/members";
import { requireVerified } from "@/lib/session";
export default async function Page() {
  const u = await requireVerified(), ids = await sql`select target_id from shortlisted_profiles where profile_id = ${u.profile_id} order by created_at desc`;
  const cs = await findMembers(u, { ids: ids.map((r) => r.target_id) });
  return <><PageHead title="Shortlisted profiles" lead="Only you can see this list." />{cs.length ? <Grid>{cs.map((c) => <MemberCard key={c.id} c={c} />)}</Grid> : <Empty title="Keep the ones you want to come back to" action={{ href: "/dashboard/matches", label: "Find matches" }}>Choose Shortlist on any profile and it will be saved here.</Empty>}</>;
}
