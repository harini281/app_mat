import { redirect } from "next/navigation";
import { Grid, MemberCard } from "@/components/member-card";
import { Empty, PageHead } from "@/components/ui";
import { recommended } from "@/lib/members";
import { requireVerified } from "@/lib/session";
export default async function Page() {
  const u = await requireVerified(); if (u.profile_status !== "approved") redirect("/dashboard");
  const cs = await recommended(u);
  return <><PageHead title="Recommended matches" lead="Members who meet at least half of what you asked for. We also consider whether you suit what they asked for. It is a starting point, not a prediction." />
    {cs.length ? <Grid>{cs.map((c) => <MemberCard key={c.id} c={c} />)}</Grid> : <Empty title="No recommendations right now" action={{ href: "/dashboard/preferences", label: "Adjust preferences" }}>Widen your age range or add another city to see more people.</Empty>}</>;
}
