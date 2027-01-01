"use client";
import { useState } from "react";
export function CampaignLink({ site }: { site: string }) {
  const [ch, setCh] = useState("facebook"), [c, setC] = useState(""), [r, setR] = useState(""), [done, setDone] = useState(false);
  const q = new URLSearchParams(); if (c.trim()) q.set("c", c.trim().toLowerCase().replace(/\s+/g, "-")); if (r.trim()) q.set("ref", r.trim());
  const url = `${site}/join/${ch}${q.size ? `?${q}` : ""}`;
  return <section className="panel p-5"><h2 className="mb-4 text-2xl text-burgundy">Make a campaign link</h2><div className="grid gap-4 sm:grid-cols-3"><div><label className="label" htmlFor="c1">Channel</label><select id="c1" className="field" value={ch} onChange={(e) => setCh(e.target.value)}><option value="facebook">Facebook advert or post</option><option value="whatsapp">WhatsApp message</option></select></div><div><label className="label" htmlFor="c2">Campaign name</label><input id="c2" className="field" value={c} placeholder="avurudu-2027" onChange={(e) => setC(e.target.value)} /></div><div><label className="label" htmlFor="c3">Referral ID (optional)</label><input id="c3" className="field" value={r} onChange={(e) => setR(e.target.value)} /></div></div>
    <div className="mt-4 flex flex-wrap items-center gap-3"><code className="break-all rounded-lg bg-ivory-deep px-3 py-2">{url}</code><button type="button" className="btn btn-primary btn-sm" onClick={async () => { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); }}>{done ? "Copied" : "Copy link"}</button></div></section>;
}
