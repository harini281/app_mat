import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
export const dynamic = "force-dynamic";
/** Public pages only. Member profiles are never listed. */
export default function sitemap(): MetadataRoute.Sitemap { return ["", "/register", "/privacy", "/terms", "/safety"].map((p) => ({ url: `${env.siteUrl}${p}`, changeFrequency: p ? "monthly" : "weekly", priority: p ? 0.5 : 1 })); }
