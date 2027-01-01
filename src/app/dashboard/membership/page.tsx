import { startCheckout } from "@/actions/member";
import { Submit } from "@/components/form";
import { Notice, PageHead } from "@/components/ui";
import { membershipOf, plans } from "@/lib/billing";
import { date, money } from "@/lib/format";
import { paymentsAvailable } from "@/lib/payhere";
import { requireVerified } from "@/lib/session";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams, u = await requireVerified(), [mine, all] = await Promise.all([membershipOf(u.id), plans()]), open = paymentsAvailable();
  return <><PageHead title="Membership plans" lead={mine.ends_at ? `You are on ${mine.name} until ${date(mine.ends_at)}. Nothing renews on its own.` : "You are on the Free plan. Upgrades are paid once and never renew on their own."} />
    {(!open || q.unavailable) && <div className="mb-6"><Notice>Online payment is not open yet. Please check back soon.</Notice></div>}{q.slow && <div className="mb-6"><Notice>Too many payment attempts. Wait an hour, then try again.</Notice></div>}
    <div className="grid gap-5 lg:grid-cols-3">{all.map((p) => { const cur = p.code === mine.code, dark = p.code === "elite"; return (
      <section key={p.code} className={`flex flex-col rounded-3xl p-7 ${dark ? "dark-stage bg-burgundy text-ivory" : "panel"}`}><div className="flex items-start justify-between gap-2"><h2 className="text-4xl">{p.name}</h2>{cur && <span className="tag tag-good">Your plan</span>}</div><p className={dark ? "text-ivory/80" : "text-muted"}>{p.tagline}</p>
        <p className="num mt-5 font-display text-5xl">{Number(p.price) ? money(p.price, p.currency) : "Free"}</p><p className={dark ? "text-ivory/80" : "text-muted"}>{Number(p.price) ? `for ${p.duration_days} days` : "no end date"}</p>
        <ul className="my-6 space-y-2">{p.features.map((f) => <li key={f} className={`border-t pt-2 ${dark ? "border-ivory/20" : "border-line"}`}>{f}</li>)}</ul>
        {Number(p.price) > 0 && <form action={startCheckout} className="mt-auto"><input type="hidden" name="plan" value={p.code} /><Submit className={`btn w-full ${dark ? "btn-gold" : "btn-primary"}`} busy="Opening checkout…">{cur ? `Extend ${p.name}` : `Get ${p.name}`}</Submit></form>}</section>); })}</div></>;
}
