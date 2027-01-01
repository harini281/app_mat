import type { Metadata, Viewport } from "next";
import { env } from "@/lib/env";
import { site } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: site.title, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { type: "website", siteName: site.name, title: site.title, description: site.description, locale: "en_LK" },
  twitter: { card: "summary_large_image" },
};
// Every page is rendered per request so its scripts carry the security nonce from proxy.ts.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#1b050c", width: "device-width", initialScale: 1 };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-burgundy focus:px-4 focus:py-3 focus:text-ivory">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
