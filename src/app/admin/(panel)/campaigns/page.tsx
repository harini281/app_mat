import { CampaignLink } from "@/components/campaign-link";
import { PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { dateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
export default async function Page() {
  await requireAdmin("analytics.view");
  const [groups, latest] = await Promise.all([sql`select s.source, coalesce(s.campaign, 'No campaign name') as campaign, count(*)::int as n, count(*) filter (where p.status <> 'draft')::int as sent, count(*) filter (where p.status = 'approved')::int as ok, count(distinct pay.user_id)::int as paid from social_registrations s join user_profiles p on p.user_id = s.user_id left join payments pay on pay.user_id = s.user_id and pay.status = 'paid' group by 1, 2 order by n desc limit 100`,
    sql`select s.*, p.display_id from social_registrations s join user_profiles p on p.user_id = s.user_id where s.source <> 'direct' order by s.registered_at desc limit 25`]);
  return <><PageHead title="Campaigns" lead="Every registration is saved once, with the channel and campaign that brought it." /><CampaignLink site={env.siteUrl} />
    <section className="panel mt-6 overflow-x-auto"><h2 className="p-5 pb-1 text-2xl text-burgundy">Results by campaign</h2><table className="table"><thead><tr><th>Source</th><th>Campaign</th><th>Registered</th><th>Sent a profile</th><th>Approved</th><th>Paid</th></tr></thead><tbody>{groups.map((g) => <tr key={g.source + g.campaign}><td className="capitalize">{g.source}</td><td>{g.campaign}</td>{[g.n, g.sent, g.ok, g.paid].map((x, i) => <td key={i} className="num">{x}</td>)}</tr>)}</tbody></table></section>
    <section className="panel mt-6 overflow-x-auto"><h2 className="p-5 pb-1 text-2xl text-burgundy">Latest campaign registrations</h2><table className="table"><thead><tr><th>Member</th><th>Source</th><th>Campaign</th><th>Referral ID</th><th>Registered</th></tr></thead><tbody>{latest.map((r) => <tr key={r.id}><td>{r.display_id}</td><td className="capitalize">{r.source}</td><td>{r.campaign}</td><td>{r.referral_id}</td><td className="whitespace-nowrap">{dateTime(r.registered_at)}</td></tr>)}</tbody></table></section></>;
}
