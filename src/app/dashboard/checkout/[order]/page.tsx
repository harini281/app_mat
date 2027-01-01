import { notFound, redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { money } from "@/lib/format";
import { amount2, checkoutHash, checkoutUrl, merchantId, simulator } from "@/lib/payhere";
import { requireVerified } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ order: string }> }) {
  const { order } = await params, u = await requireVerified();
  const [p] = await sql`select * from payments where order_ref = ${order} and user_id = ${u.id}`;
  if (!p) notFound(); if (p.status !== "pending") redirect(`/dashboard/payments?order=${order}`);
  const [first, ...rest] = u.full_name.split(/\s+/), [loc] = await sql`select city, country from user_profiles where id = ${u.profile_id}`;
  const fields: Record<string, string> = { merchant_id: merchantId(), return_url: `${env.siteUrl}/dashboard/payments?order=${order}`, cancel_url: `${env.siteUrl}/dashboard/payments?order=${order}&cancelled=1`, notify_url: `${env.siteUrl}/api/webhooks/payhere`,
    order_id: p.order_ref, items: `${p.plan_name} membership, ${p.duration_days} days`, currency: p.currency, amount: amount2(p.amount), first_name: first, last_name: rest.join(" ") || first, email: u.email!, phone: u.phone!, address: loc.city || "Sri Lanka", city: loc.city || "Colombo", country: loc.country || "Sri Lanka", hash: checkoutHash(p.order_ref, p.amount, p.currency) };
  return <div className="panel mx-auto max-w-lg p-7"><h1 className="title text-burgundy">Check your order</h1><dl className="my-6 divide-y divide-line border-y border-line">{[["Membership", p.plan_name], ["Length", `${p.duration_days} days`], ["Order", p.order_ref], ["Total", money(p.amount, p.currency)]].map(([a, b]) => <div key={a} className="flex justify-between gap-4 py-3"><dt className="text-muted">{a}</dt><dd className="num font-semibold">{b}</dd></div>)}</dl>
    <form method="post" action={checkoutUrl()}>{Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<button className="btn btn-primary w-full">Pay {money(p.amount, p.currency)}{simulator() ? " (test)" : " with PayHere"}</button></form><p className="hint mt-4">You pay on PayHere’s secure page. We never see your card number. One payment, no automatic renewal.</p></div>;
}
