import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { Empty, Notice, PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { date, money } from "@/lib/format";
import { requireVerified } from "@/lib/session";
const S: Record<string, [string, string]> = { pending: ["tag-warn", "Waiting for confirmation"], paid: ["tag-good", "Paid"], failed: ["tag-bad", "Failed"], cancelled: ["", "Cancelled"], chargeback: ["tag-bad", "Reversed by bank"] };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams, u = await requireVerified(), ps = await sql`select * from payments where user_id = ${u.id} order by created_at desc limit 100`;
  // The address bar only says which order to look at. Its status always comes from the database.
  const o = ps.find((p) => p.order_ref === q.order);
  return <><PageHead title="Payments" lead="Your payment history and invoices."><Link href="/dashboard/membership" className="btn btn-line">Membership plans</Link></PageHead>
    {o && <div className="mb-6">{o.status === "paid" ? <Notice tone="good"><strong>Payment confirmed.</strong> Your {o.plan_name} membership is active.</Notice> : o.status === "pending" ? <><Notice>{q.cancelled ? "You left before paying. Nothing was charged." : "We are waiting for PayHere to confirm this payment. This page updates on its own, usually within a minute."}</Notice>{!q.cancelled && <AutoRefresh />}</> : <Notice tone="bad">This payment did not go through. You can try again from Membership plans.</Notice>}</div>}
    {ps.length ? <div className="panel overflow-x-auto"><table className="table"><thead><tr><th>Date</th><th>Membership</th><th>Amount</th><th>Status</th><th>Order</th><th>Invoice</th></tr></thead><tbody>{ps.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{date(p.created_at)}</td><td>{p.plan_name}</td><td className="num whitespace-nowrap">{money(p.amount, p.currency)}</td><td><span className={`tag ${S[p.status][0]}`}>{S[p.status][1]}</span></td><td className="num whitespace-nowrap">{p.order_ref}</td><td>{p.invoice_no ? <Link className="link whitespace-nowrap" href={`/dashboard/payments/${p.id}`}>{p.invoice_no}</Link> : <span className="text-muted">None</span>}</td></tr>)}</tbody></table></div> : <Empty title="No payments yet" action={{ href: "/dashboard/membership", label: "See plans" }}>Invoices appear here after you upgrade.</Empty>}</>;
}
