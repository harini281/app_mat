import { createHash } from "node:crypto";
import { env, isDev } from "./env";
import { safeEqual } from "./security";

/** PayHere Checkout (Sri Lanka). Formulae follow support.payhere.lk, Checkout API. */
const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();
const TEST = { id: "TEST-MERCHANT", secret: "local-test-secret" };
export const payhereLive = () => Boolean(env.payhere.id && env.payhere.secret);
export const simulator = () => isDev && !payhereLive();
export const paymentsAvailable = () => payhereLive() || simulator();
const creds = () => {
  if (payhereLive()) return { id: env.payhere.id!, secret: env.payhere.secret! };
  if (simulator()) return TEST;
  throw new Error("Payments are not configured");
};
export const amount2 = (n: number | string) => Number(n).toFixed(2);
export const checkoutUrl = () => simulator() ? "/dev/pay" : `https://${env.payhere.sandbox ? "sandbox" : "www"}.payhere.lk/pay/checkout`;

export function checkoutHash(order: string, amount: number | string, currency: string, c = creds()) {
  return md5(c.id + order + amount2(amount) + currency + md5(c.secret));
}
export function notifySignature(f: { order_id: string; payhere_amount: string; payhere_currency: string; status_code: string }, c = creds()) {
  return md5(c.id + f.order_id + f.payhere_amount + f.payhere_currency + f.status_code + md5(c.secret));
}
export function validNotification(f: Record<string, string>, c = creds()) {
  return f.merchant_id === c.id && safeEqual(notifySignature(f as never, c), (f.md5sig ?? "").toUpperCase());
}
export const merchantId = () => creds().id;
