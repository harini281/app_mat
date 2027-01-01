import Link from "next/link";
import { DailyBars, ShareBars } from "@/components/bars";
import { Notice, PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { money } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireAdmin } from "@/lib/session";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const a = await requireAdmin(), denied = (await searchParams).denied && <div className="mb-6"><Notice tone="bad">Your role does not include that page.</Notice></div>;
  if (!can(a.role, "analytics.view")) return <>{denied}<PageHead title={`Hello, ${a.name.split(" ")[0]}`} lead="Choose a section from the menu." /></>;
  const [[t], days, src] = await Promise.all([
    sql`select count(*)::int as total, count(*) filter (where p.gender = 'male')::int as male, count(*) filter (where p.gender = 'female')::int as female, count(*) filter (where u.created_at > now() - interval '7 days')::int as fresh,
      count(*) filter (where p.status = 'pending')::int as pending, count(*) filter (where p.status = 'approved')::int as approved, count(*) filter (where p.status = 'rejected')::int as rejected, bool_or(u.is_sample) as sample,
      (select count(distinct user_id)::int from memberships where status = 'active' and ends_at > now()) as subs, (select coalesce(sum(amount),0) from payments where status = 'paid') as revenue, (select coalesce(sum(amount),0) from payments where status = 'paid' and paid_at >= date_trunc('month', now())) as month
      from users u join user_profiles p on p.user_id = u.id where u.status <> 'deleted'`,
    sql<{ day: string; n: number }[]>`select to_char(d, 'DD Mon') as day, count(u.id)::int as n from generate_series((now() at time zone 'Asia/Colombo')::date - 29, (now() at time zone 'Asia/Colombo')::date, interval '1 day') d left join users u on (u.created_at at time zone 'Asia/Colombo')::date = d::date group by d order by d`,
    sql<{ source: string; n: number }[]>`select source, count(*)::int as n from social_registrations group by source`]);
  const of = (s: string) => src.find((x) => x.source === s)?.n ?? 0;
  const T = ({ l, v, href }: { l: string; v: React.ReactNode; href?: string }) => { const b = <><p className="text-muted">{l}</p><p className="num mt-1 text-3xl font-semibold">{v}</p></>; return href ? <Link href={href} className="panel block p-5 hover:border-rose">{b}</Link> : <div className="panel p-5">{b}</div>; };
  return <>{denied}<PageHead title="Overview" />{t.sample && <div className="mb-6"><Notice>These figures include sample members made for development.</Notice></div>}
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><T l="Registrations" v={t.total} href="/admin/users" /><T l="New this week" v={t.fresh} /><T l="Women" v={t.female} href="/admin/users?gender=female" /><T l="Men" v={t.male} href="/admin/users?gender=male" /><T l="Waiting for review" v={t.pending} href="/admin/approvals" /><T l="Approved" v={t.approved} href="/admin/users?profile=approved" /><T l="Rejected" v={t.rejected} href="/admin/users?profile=rejected" /><T l="Active memberships" v={t.subs} />{can(a.role, "payments.view") && <><T l="Revenue this month" v={money(t.month)} href="/admin/payments" /><T l="Revenue in total" v={money(t.revenue)} href="/admin/payments" /></>}<T l="From Facebook" v={of("facebook")} href="/admin/campaigns" /><T l="From WhatsApp" v={of("whatsapp")} href="/admin/campaigns" /></div>
    <div className="mt-6 grid gap-6 lg:grid-cols-[1.7fr_1fr]"><section className="panel min-w-0 p-6"><h2 className="mb-4 text-2xl text-burgundy">New accounts, last 30 days</h2><DailyBars data={[...days]} label="New accounts per day over the last 30 days" /></section><section className="panel p-6"><h2 className="mb-4 text-2xl text-burgundy">Where members come from</h2><ShareBars data={[["facebook", "Facebook"], ["whatsapp", "WhatsApp"], ["referral", "Referral"], ["direct", "Direct"], ["other", "Other"]].map(([k, label]) => ({ label, n: of(k) }))} /></section></div></>;
}
