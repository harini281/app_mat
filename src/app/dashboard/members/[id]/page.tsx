import { Check, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Portrait, ShortlistButton } from "@/components/member-card";
import { InterestForm, SafetyForms } from "@/components/member-forms";
import { show } from "@/components/summary";
import { MatchRings } from "@/components/ui";
import { sql } from "@/lib/db";
import { height } from "@/lib/format";
import { canSeePhotos, findMembers, ownRecord } from "@/lib/members";
import { key, SECTIONS, type Field, type SectionKey } from "@/lib/sections";
import { requireVerified } from "@/lib/session";

export const metadata: Metadata = { title: "Member profile", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await requireVerified();
  if (u.profile_status !== "approved") redirect("/dashboard");
  const [t] = await sql`select id, searchable from user_profiles where display_id = ${id}`;
  if (t?.id === u.profile_id) redirect("/dashboard/profile");
  const [c] = t ? await findMembers(u, { ids: [t.id], anyVisibility: true }) : [];
  // A hidden profile stays open only to people already connected with them.
  if (!c || (!t.searchable && !c.sent && !c.received)) notFound();
  await sql`insert into profile_views (viewer_id, viewed_id) select ${u.profile_id}, ${c.id} from user_profiles where id = ${u.profile_id} and record_views on conflict do nothing`;
  const row = await ownRecord(c.id), linked = c.sent === "accepted" || c.received === "accepted";
  const photos = (await canSeePhotos(u, c.id)) ? await sql`select id from profile_photos where profile_id = ${c.id} and status = 'approved' order by is_primary desc, created_at` : [];
  const hide = new Set(["date_of_birth", "about", "expectations", "gender", ...(row.show_income ? [] : ["monthly_income"]), ...(linked ? [] : ["company"])]);
  const Facts = ({ s }: { s: SectionKey }) => { const fs = (SECTIONS[s].fields as Field[]).filter((f) => !hide.has(f.name)).map((f) => [f, show(f, row[key(f)])] as const).filter(([, v]) => v);
    return fs.length ? <section className="border-t border-line py-7"><h2 className="mb-4 text-3xl text-burgundy">{s === "preferences" ? "Looking for" : SECTIONS[s].title}</h2><dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{fs.map(([f, v]) => <div key={f.name} className={f.wide ? "sm:col-span-2" : ""}><dt className="text-sm text-muted">{f.label}</dt><dd className="whitespace-pre-line font-medium">{v}</dd></div>)}</dl></section> : null; };
  return (
    <div className="grid gap-8 lg:grid-cols-[23rem_1fr] lg:gap-12">
      <div className="lg:sticky lg:top-8 lg:self-start">
        <Portrait c={c} size="full" className="aspect-[4/5] w-full rounded-3xl" />
        {photos.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto">{photos.slice(1).map((p, i) => <a key={p.id} href={`/api/photos/${p.id}`} target="_blank" rel="noopener" className="shrink-0">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/api/photos/${p.id}?size=thumb`} alt={`${c.name}, photo ${i + 2}`} className="h-24 w-20 rounded-xl object-cover" /></a>)}</div>}
        <div className="mt-5 flex flex-wrap gap-2"><InterestForm id={c.id} sent={c.sent} received={c.received} name={c.name} /><ShortlistButton id={c.id} on={c.shortlisted} wide /></div>
        <div className="mt-2"><SafetyForms id={c.id} name={c.name} /></div>
      </div>
      <div className="min-w-0">
        <h1 className="display text-[clamp(3rem,8vw,6.5rem)] text-burgundy">{c.name}</h1>
        <p className="mt-3 text-xl">{[`${c.age} years`, c.height ? height(c.height) : null, [c.city, c.country].filter(Boolean).join(", ")].filter(Boolean).join(". ")}</p>
        <ul className="mt-4 flex flex-wrap gap-2"><li className="tag"><Check size={14} aria-hidden="true" />Phone confirmed</li><li className="tag"><Check size={14} aria-hidden="true" />Email confirmed</li><li className="tag"><Check size={14} aria-hidden="true" />Profile reviewed</li><li className={`tag ${c.idVerified ? "tag-good" : "tag-warn"}`}>{c.idVerified ? <><ShieldCheck size={14} aria-hidden="true" />ID verified</> : "Identity not verified"}</li></ul>
        <section className="glass-light mt-7 rounded-3xl p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-3xl text-burgundy">Against your preferences</h2><MatchRings percent={c.match.percent} size={78} /></div>
          <div className="mt-5 grid gap-6 sm:grid-cols-2"><div><h3 className="font-sans text-base font-semibold tracking-normal text-good">What fits</h3><ul className="mt-2 space-y-1.5">{c.match.matches.map((l) => <li key={l.criterion}>{l.label}: {l.note}</li>)}{!c.match.matches.length && <li className="text-muted">Nothing you asked for yet</li>}</ul></div><div><h3 className="font-sans text-base font-semibold tracking-normal text-rose-ink">What differs</h3><ul className="mt-2 space-y-1.5">{c.match.differences.map((l) => <li key={l.criterion}>{l.label}: {l.note}</li>)}{!c.match.differences.length && <li className="text-muted">No differences</li>}</ul></div></div>
          {c.match.unknown.length > 0 && <p className="mt-4 text-muted">They have not answered: {c.match.unknown.join(", ").toLowerCase()}.</p>}</section>
        {row.about && <p className="whitespace-pre-line py-8 font-display text-2xl leading-snug">{row.about}</p>}
        {(["personal", "career", "family", "lifestyle", "preferences"] as const).map((s) => <Facts key={s} s={s} />)}
        {row.pref_expectations && <p className="whitespace-pre-line border-t border-line py-7 text-lg">{row.pref_expectations}</p>}
      </div>
    </div>
  );
}
