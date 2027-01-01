import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { env, facebookEnabled, isDev } from "@/lib/env";
import { newToken } from "@/lib/security";

export async function GET(req: NextRequest) {
  if (!facebookEnabled()) return NextResponse.redirect(`${env.siteUrl}/login?notice=facebook_off`);
  const state = `${req.nextUrl.searchParams.get("link") ? "link" : "login"}.${newToken()}`;
  (await cookies()).set("ev_oauth", state, { httpOnly: true, secure: !isDev, sameSite: "lax", maxAge: 600, path: "/api/auth/facebook" });
  const q = new URLSearchParams({ client_id: env.facebook.id!, redirect_uri: `${env.siteUrl}/api/auth/facebook/callback`, state, scope: "public_profile,email", response_type: "code" });
  return NextResponse.redirect(`https://www.facebook.com/${env.graphVersion}/dialog/oauth?${q}`);
}
