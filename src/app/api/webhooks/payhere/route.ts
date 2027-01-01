import { handleGatewayCallback } from "@/lib/billing";
/** PayHere calls this from its own servers. Nothing is trusted until the signature matches. */
export async function POST(req: Request) {
  const body = await req.text(); if (body.length > 20_000) return new Response("Too large", { status: 413 });
  const outcome = await handleGatewayCallback(Object.fromEntries(new URLSearchParams(body)));
  return new Response(outcome === "bad_signature" ? "Invalid signature" : "OK", { status: outcome === "bad_signature" ? 400 : 200 });
}
