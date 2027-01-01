import "server-only";
import { cache } from "react";
import { sql } from "./db";
import { env } from "./env";
import { site } from "./site";

/** Text an administrator can change without a deployment. Defaults live here. */
export const CONTENT = {
  hero_title: { label: "Headline", value: "Your Journey to Forever Begins Here" },
  hero_text: { label: "Supporting text", value: "Discover meaningful connections. Meet your perfect life partner." },
  facebook_title: { label: "Facebook campaign headline", value: "You found us on Facebook. Now find each other." },
  facebook_text: { label: "Facebook campaign text", value: "Create your profile in about ten minutes. We check every one before it goes live, and nothing is ever posted to your Facebook page." },
  whatsapp_title: { label: "WhatsApp campaign headline", value: "Start here, and we will help you on WhatsApp" },
  whatsapp_text: { label: "WhatsApp campaign text", value: "Create your profile in about ten minutes. If you get stuck on any step, message us and a person will reply." },
  contact_email: { label: "Contact email", value: "" },
  contact_phone: { label: "Contact phone", value: "" },
  contact_address: { label: "Address", value: "" },
  facebook_url: { label: "Facebook page link", value: "" },
  instagram_url: { label: "Instagram link", value: "" },
  youtube_url: { label: "YouTube link", value: "" },
} as const;
export type ContentKey = keyof typeof CONTENT;
export const content = cache(async () => {
  const rows = await sql<{ key: string; value: string }[]>`select key, value from site_content`;
  const saved = new Map(rows.map((r) => [r.key, r.value]));
  const out = Object.fromEntries(Object.entries(CONTENT).map(([k, d]) => [k, saved.get(k) || d.value])) as Record<ContentKey, string>;
  return { ...out, hero_image: saved.get("hero_image") || null };
});
export const whatsappLink = (text: string) => env.whatsapp.contact ? `https://wa.me/${env.whatsapp.contact}?text=${encodeURIComponent(text)}` : null;
export const joinText = `Hello ${site.name}, I would like to create a profile.`;
