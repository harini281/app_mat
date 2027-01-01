import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createAccount } from "@/lib/accounts";
import { sql } from "@/lib/db";
import { env, facebookEnabled } from "@/lib/env";
import { hmac, safeEqual } from "@/lib/security";
import { getUser, startSession } from "@/lib/session";

const go = (path: string) => NextResponse.redirect(`${env.siteUrl}${path}`);
export async function GET(req: NextRequest) {
  if (!facebookEnabled()) return go("/login?notice=facebook_off");
  const q = req.nextUrl.searchParams, jar = await cookies(), saved = jar.get("ev_oauth")?.value ?? "", state = q.get("state") ?? "";
  jar.set("ev_oauth", "", { path: "/api/auth/facebook", maxAge: 0 });
  if (!q.get("code") || !saved || !safeEqual(saved, state)) return go("/login?notice=facebook_failed");
  try {
    const base = `https://graph.facebook.com/${env.graphVersion}`;
    const t = await fetch(`${base}/oauth/access_token?${new URLSearchParams({ client_id: env.facebook.id!, client_secret: env.facebook.secret!, redirect_uri: `${env.siteUrl}/api/auth/facebook/callback`, code: q.get("code")! })}`, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    const token = (await t.json()).access_token as string | undefined;
    if (!t.ok || !token) return go("/login?notice=facebook_failed");
    const m = await fetch(`${base}/me?${new URLSearchParams({ fields: "id,name,email", appsecret_proof: hmac(token, env.facebook.secret!) })}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
    const me = (await m.json()) as { id?: string; name?: string; email?: string };
    if (!m.ok || !me.id) return go("/login?notice=facebook_failed");

    const [known] = await sql`select id, status from users where facebook_id = ${me.id}`;
    if (saved.startsWith("link.")) {
      const u = await getUser();
      if (!u) return go("/login");
      if (known && known.id !== u.id) return go("/dashboard/settings?notice=facebook_taken");
      await sql`update users set facebook_id = ${me.id} where id = ${u.id}`;
      return go("/dashboard/settings?notice=facebook_linked");
    }
    if (known) {
      if (known.status !== "active") return go("/login?notice=inactive");
      await startSession(known.id);
      return go("/dashboard");
    }
    // Never attach Facebook to an existing account just because the emails match. The owner logs in and links it.
    if (me.email) { const [taken] = await sql`select 1 from users where email = ${me.email}`; if (taken) return go("/login?notice=facebook_email"); }
    const id = await createAccount({ full_name: (me.name ?? "Member").slice(0, 100).padEnd(2, "."), email: me.email ?? null, phone: null, whatsapp_number: null, password_hash: null, facebook_id: me.id, whatsapp_consent: false });
    await startSession(id);
    return go("/verify");
  } catch (e) { console.error("facebook login", e); return go("/login?notice=facebook_failed"); }
}
