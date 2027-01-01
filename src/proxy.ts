import { NextResponse, type NextRequest } from "next/server";
import { ATTR_COOKIE, readAttribution } from "@/lib/attribution";

/** Adds a per-request content security policy and remembers which campaign brought a visitor here. */
export function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:", "font-src 'self' data:", `connect-src 'self' blob: data:${dev ? " ws:" : ""}`, "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'",
    "form-action 'self' https://www.payhere.lk https://sandbox.payhere.lk https://www.facebook.com", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("content-security-policy", csp);
  const a = req.method === "GET" ? readAttribution(req.nextUrl) : null;
  if (a) res.cookies.set(ATTR_COOKIE, JSON.stringify(a), { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", maxAge: 30 * 86400, path: "/" });
  return res;
}
export const config = { matcher: [{ source: "/((?!_next/static|_next/image|favicon|icon|.*\\.(?:webp|png|jpg|svg|ico|txt|xml)$).*)", missing: [{ type: "header", key: "next-router-prefetch" }] }] };
