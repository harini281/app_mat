import "server-only";
import { sql } from "./db";
import { date } from "./format";
import { notify } from "./notify";
import { amount2, validNotification } from "./payhere";

export type Plan = { code: "free" | "premium" | "elite"; name: string; tagline: string; price: string; currency: string; duration_days: number; interests_per_month: number;
  advanced_search: boolean; see_viewers: boolean; visibility_boost: number; assisted: boolean; features: string[]; active: boolean };
export type Membership = Plan & { ends_at: Date | null };

export const plans = () => sql<Plan[]>`select * from membership_plans where active or code = 'free' order by sort`;
export async function membershipOf(userId: string): Promise<Membership> {
  const [m] = await sql<Membership[]>`
    select p.*, m.ends_at from memberships m join membership_plans p on p.code = m.plan_code
    where m.user_id = ${userId} and m.status = 'active' and m.starts_at <= now() and m.ends_at > now() order by p.sort desc, m.ends_at desc limit 1`;
  if (m) return m;
  const [free] = await sql<Membership[]>`select *, null::timestamptz as ends_at from membership_plans where code = 'free'`;
  return free;
}

/** The only place a payment becomes "paid". Called by the gateway's signed server callback, never by the browser. */
export async function handleGatewayCallback(f: Record<string, string>): Promise<string> {
  const valid = validNotification(f);
  const { card_no: _a, card_holder_name: _b, card_expiry: _c, ...safe } = f; // never keep card details
  const log = async (outcome: string, tx: any = sql) => {
    await tx`insert into payment_events (order_ref, status_code, signature_valid, outcome, payload) values (${f.order_id ?? null}, ${f.status_code ?? null}, ${valid}, ${outcome}, ${sql.json(safe)})`;
    return outcome;
  };
  if (!valid) return log("bad_signature");
  const done = await sql.begin(async (tx) => {
    const [p] = await tx`select * from payments where order_ref = ${f.order_id} for update`;
    if (!p) return { outcome: await log("unknown_order", tx) };
    if (amount2(p.amount) !== amount2(f.payhere_amount) || p.currency !== f.payhere_currency) return { outcome: await log("amount_mismatch", tx) };
    if (f.status_code === "2") {
      if (p.status === "paid") return { outcome: await log("duplicate", tx) };
      if (p.status === "chargeback") return { outcome: await log("ignored_after_chargeback", tx) };
      const [n] = await tx`select nextval('invoice_seq') as n`;
      const year = new Date().getFullYear();
      await tx`update payments set status = 'paid', paid_at = now(), gateway_ref = ${f.payment_id || null}, method = ${f.method || null},
        invoice_no = ${`INV-${year}-${String(n.n).padStart(5, "0")}`} where id = ${p.id}`;
      if (!p.user_id) return { outcome: await log("paid_no_user", tx) };
      // Paying for the same plan again extends it. A different plan starts today.
      const [cur] = await tx`select max(ends_at) as e from memberships where user_id = ${p.user_id} and plan_code = ${p.plan_code} and status = 'active' and ends_at > now()`;
      const from = cur.e ?? new Date();
      const [m] = await tx`insert into memberships (user_id, plan_code, payment_id, starts_at, ends_at)
        values (${p.user_id}, ${p.plan_code}, ${p.id}, ${from}, ${from}::timestamptz + make_interval(days => ${p.duration_days})) returning ends_at`;
      return { outcome: await log("paid", tx), paid: { user: p.user_id as string, plan: p.plan_name as string, ends: m.ends_at as Date } };
    }
    if (f.status_code === "-3") {
      await tx`update payments set status = 'chargeback' where id = ${p.id}`;
      await tx`update memberships set status = 'cancelled' where payment_id = ${p.id}`;
      return { outcome: await log("chargeback", tx) };
    }
    if (p.status === "pending" && (f.status_code === "-1" || f.status_code === "-2")) {
      await tx`update payments set status = ${f.status_code === "-1" ? "cancelled" : "failed"} where id = ${p.id}`;
      return { outcome: await log("not_paid", tx) };
    }
    return { outcome: await log("no_change", tx) };
  });
  if (done.paid) await notify(done.paid.user, { type: "membership", title: `${done.paid.plan} membership is active`, body: `It runs until ${date(done.paid.ends)}. Your invoice is ready.`,
    href: "/dashboard/payments", template: "membership_active", params: [done.paid.plan, date(done.paid.ends)] });
  return done.outcome;
}
