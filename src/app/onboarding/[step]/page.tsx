import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { submitProfile } from "@/actions/profile";
import { ActionForm, Submit } from "@/components/form";
import { ConsentBoxes } from "@/components/consent-boxes";
import { PhotoManager, type Photo } from "@/components/photo-manager";
import { SectionForm } from "@/components/section-form";
import { Summary } from "@/components/summary";
import { Brand, Notice } from "@/components/ui";
import { sql } from "@/lib/db";
import { ownRecord } from "@/lib/members";
import { isSection, key, missingIn, SECTION_KEYS, SECTIONS, type Field } from "@/lib/sections";
import { requireVerified } from "@/lib/session";

export const metadata: Metadata = { title: "Your profile" };
const STEPS = [...SECTION_KEYS, "photos", "review"] as const;
const names: Record<string, string> = { photos: "Photos", review: "Review and send" };

export default async function Page({ params, searchParams }: { params: Promise<{ step: string }>; searchParams: Promise<{ from?: string }> }) {
  const { step } = await params, from = (await searchParams).from;
  if (!(STEPS as readonly string[]).includes(step)) notFound();
  const u = await requireVerified();
  if (u.profile_status === "approved" || u.profile_status === "pending") redirect("/dashboard/profile");
  const row = await ownRecord(u.profile_id);
  const photos = await sql<Photo[]>`select id, is_primary, status from profile_photos where profile_id = ${u.profile_id} order by is_primary desc, created_at`;
  const i = STEPS.indexOf(step as (typeof STEPS)[number]), n = i + 2;
  const done = (s: string) => (isSection(s) ? missingIn(s, row).length === 0 : s === "photos" ? photos.length > 0 : false);
  const title = isSection(step) ? SECTIONS[step].title : step === "photos" ? "Your photos" : "Review and send";
  const lead = isSection(step) ? SECTIONS[step].lead : step === "photos" ? "One clear photo is enough to start. You decide who sees it." : "Read it through as another family would. You can change any section.";
  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[19rem_1fr]">
      <aside className="dark-stage bg-burgundy text-ivory lg:sticky lg:top-0 lg:h-svh lg:overflow-auto">
        <div className="flex items-center justify-between px-5 py-4 lg:block lg:px-8 lg:py-8"><Brand tone="gold" href="/dashboard" />
          <p className="text-right lg:mt-10 lg:text-left"><span className="lg:block lg:font-display lg:text-6xl num">{u.completion}%</span> <span className="lg:mt-1 lg:block">complete</span></p></div>
        <ol className="hidden px-4 pb-8 lg:block">
          <li className="flex items-center gap-3 px-4 py-2.5 text-ivory/75"><Dot ok n={1} />Account</li>
          {STEPS.map((s, j) => <li key={s}><Link href={`/onboarding/${s}`} aria-current={s === step ? "step" : undefined} className={`flex items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-ivory/10 ${s === step ? "bg-ivory/15 font-semibold" : ""}`}><Dot ok={done(s)} n={j + 2} />{isSection(s) ? SECTIONS[s].title : names[s]}</Link></li>)}
        </ol>
        <div className="flex gap-1 px-5 pb-4 lg:hidden" role="progressbar" aria-label="Steps" aria-valuemin={1} aria-valuemax={8} aria-valuenow={n}>{[1, 2, 3, 4, 5, 6, 7, 8].map((x) => <span key={x} className={`h-1.5 flex-1 rounded-full ${x <= n ? "bg-gold" : "bg-ivory/25"}`} />)}</div>
      </aside>
      <main id="main" className="px-5 py-8 sm:px-10 lg:px-16 lg:py-14">
        <div className="mx-auto max-w-3xl">
          <p className="text-muted">Step {n} of 8</p><h1 className="display mt-2 text-[clamp(2.6rem,6vw,5rem)] text-burgundy">{title}</h1><p className="mb-9 mt-3 max-w-xl text-lg text-muted">{lead}</p>
          {u.review_note && <div className="mb-8"><Notice tone={u.profile_status === "rejected" ? "bad" : "warn"}><strong>{u.profile_status === "rejected" ? "We could not approve your profile." : "We need a small change."}</strong> {u.review_note} Update it, then send it again from the last step.</Notice></div>}
          {isSection(step) && <SectionForm key={step} section={step} fields={SECTIONS[step].fields as Field[]} mode="wizard" back={from === "review"} values={Object.fromEntries((SECTIONS[step].fields as Field[]).map((f) => [f.name, row[key(f)]]))} />}
          {step === "photos" && <><PhotoManager photos={[...photos]} privacy={row.photo_privacy} /><div className="mt-9 flex flex-wrap gap-3"><Link href="/onboarding/review" className="btn btn-primary px-7">Continue to review</Link><Link href="/dashboard" className="btn btn-line">Finish later</Link></div></>}
          {step === "review" && <>
            {SECTION_KEYS.map((k) => <section key={k} className="border-t border-line py-7"><div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-2xl text-burgundy">{SECTIONS[k].title}</h2><Link className="btn btn-line btn-sm" href={`/onboarding/${k}?from=review`}>Edit<span className="sr-only"> {SECTIONS[k].title}</span></Link></div><Summary section={k} row={row} /></section>)}
            <section className="border-t border-line py-7"><div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-2xl text-burgundy">Photos</h2><Link className="btn btn-line btn-sm" href="/onboarding/photos">Edit<span className="sr-only"> photos</span></Link></div>
              {photos.length ? <div className="flex flex-wrap gap-3">{photos.map((p) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={p.id} src={`/api/photos/${p.id}?size=thumb`} alt="Your uploaded photo" className="h-36 rounded-xl object-cover" />)}</div> : <p className="font-medium text-bad">Add at least one photo</p>}</section>
            <ActionForm action={submitProfile} className="panel p-6"><ConsentBoxes /><Submit className="btn btn-primary mt-6 px-7" busy="Sending…">Send for review</Submit></ActionForm></>}
        </div>
      </main>
    </div>
  );
}
const Dot = ({ ok, n }: { ok: boolean; n: number }) => <span className={`num grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${ok ? "bg-gold text-night" : "ring-1 ring-ivory/50"}`}>{ok ? <><span aria-hidden="true">✓</span><span className="sr-only">Done:</span></> : n}</span>;
