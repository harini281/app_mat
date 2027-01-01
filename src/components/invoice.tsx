import { content } from "@/lib/content";
import { date, money } from "@/lib/format";
import { site } from "@/lib/site";
import { PrintButton } from "./auto-refresh";
import { Mark } from "./logo";
export async function Invoice({ p }: { p: Record<string, any> }) {
  const c = await content();
  return <div><article className="panel mx-auto max-w-2xl p-8 sm:p-12"><div className="flex flex-wrap items-start justify-between gap-6"><div><Mark className="h-14 w-auto" /><p className="mt-3 font-display text-2xl text-burgundy">{site.name}</p><p className="whitespace-pre-line text-sm text-muted">{[c.contact_address, c.contact_email, c.contact_phone].filter(Boolean).join("\n")}</p></div><div className="sm:text-right"><h1 className="title text-burgundy">Invoice</h1><p className="num">{p.invoice_no}</p><p>{date(p.paid_at)}</p></div></div>
    <p className="mt-9 text-sm text-muted">Billed to</p><p className="font-semibold">{p.billed_name}</p><p>{p.billed_email}</p>
    <table className="table mt-7"><thead><tr><th>Item</th><th className="!text-right">Amount</th></tr></thead><tbody><tr><td>{p.plan_name} membership, {p.duration_days} days</td><td className="num text-right">{money(p.amount, p.currency)}</td></tr><tr><td className="font-semibold">Total paid</td><td className="num text-right font-semibold">{money(p.amount, p.currency)}</td></tr></tbody></table>
    <p className="mt-6 text-sm text-muted">Order {p.order_ref}. Paid through {p.gateway === "payhere" ? "PayHere" : p.gateway}{p.method ? `, ${p.method}` : ""}{p.gateway_ref ? `. Reference ${p.gateway_ref}` : ""}.{p.status === "chargeback" ? " This payment was later reversed." : ""}</p></article><div className="mt-6 text-center"><PrintButton /></div></div>;
}
