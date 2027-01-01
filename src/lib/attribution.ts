/** Campaign attribution. Shared by proxy.ts (writes the cookie) and registration (reads it). */
export const ATTR_COOKIE = "ev_src";
export type Attribution = { source: "direct" | "facebook" | "whatsapp" | "referral" | "other"; campaign?: string; referral?: string; medium?: string; content?: string; path?: string };
const tidy = (v: string | null | undefined) => v?.replace(/[^\p{L}\p{N} _.\-|:]/gu, "").trim().slice(0, 100) || undefined;

/** Returns null when the visit carries no campaign information, so an earlier campaign is not overwritten. */
export function readAttribution(url: URL): Attribution | null {
  const q = url.searchParams, src = (q.get("utm_source") ?? "").toLowerCase();
  const join = url.pathname.match(/^\/join\/(facebook|whatsapp)\/?$/)?.[1] as "facebook" | "whatsapp" | undefined;
  const campaign = tidy(q.get("c") ?? q.get("utm_campaign")), referral = tidy(q.get("ref"));
  const source = join ?? (/^(facebook|fb|instagram|ig|meta)/.test(src) || q.has("fbclid") ? "facebook" : /^(whatsapp|wa)$/.test(src) ? "whatsapp" : src ? "other" : referral ? "referral" : null);
  if (!source) return null;
  return { source, campaign, referral, medium: tidy(q.get("utm_medium")), content: tidy(q.get("utm_content")), path: url.pathname.slice(0, 200) };
}
export function parseAttribution(raw: string | undefined): Attribution {
  try {
    const a = JSON.parse(raw ?? "");
    if (["facebook", "whatsapp", "referral", "other"].includes(a.source))
      return { source: a.source, campaign: tidy(a.campaign), referral: tidy(a.referral), medium: tidy(a.medium), content: tidy(a.content), path: typeof a.path === "string" ? a.path.slice(0, 200) : undefined };
  } catch {}
  return { source: "direct" };
}
