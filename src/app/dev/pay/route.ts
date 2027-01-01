import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { checkoutHash, merchantId, notifySignature, simulator } from "@/lib/payhere";
/** Stand-in for PayHere during development only. It signs a callback and sends it to the real webhook. */
export async function POST(req: Request) {
  if (!simulator()) return new Response("Not found", { status: 404 });
  const f = Object.fromEntries((await req.formData()).entries()) as Record<string, string>;
  if (f.hash !== checkoutHash(f.order_id, f.amount, f.currency)) return new Response("Bad hash", { status: 400 });
  const n = { merchant_id: merchantId(), order_id: f.order_id, payment_id: `TEST${Date.now()}`, payhere_amount: f.amount, payhere_currency: f.currency, status_code: "2", method: "TEST" };
  await fetch(`${env.siteUrl}/api/webhooks/payhere`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ...n, md5sig: notifySignature(n) }) });
  return NextResponse.redirect(f.return_url, 303);
}
