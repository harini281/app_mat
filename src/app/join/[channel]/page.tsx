import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Landing } from "@/components/landing/landing";
import { content } from "@/lib/content";
type P = { params: Promise<{ channel: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await content(), { channel } = await params;
  const t = channel === "facebook" ? c.facebook_title : c.whatsapp_title, d = channel === "facebook" ? c.facebook_text : c.whatsapp_text;
  return { title: t, description: d, openGraph: { title: t, description: d }, robots: { index: false } };
}
/** Landing pages for adverts. proxy.ts records the campaign from ?c= or utm parameters. */
export default async function Join({ params }: P) {
  const { channel } = await params, c = await content();
  if (channel === "facebook") return <Landing title={c.facebook_title} text={c.facebook_text} source="facebook" />;
  if (channel === "whatsapp") return <Landing title={c.whatsapp_title} text={c.whatsapp_text} source="whatsapp" />;
  notFound();
}
