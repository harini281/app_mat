import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Summary } from "@/components/summary";
import { Notice, PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { date } from "@/lib/format";
import { ownRecord } from "@/lib/members";
import { SECTION_KEYS, SECTIONS } from "@/lib/sections";
import { requireVerified } from "@/lib/session";
export default async function Page() {
  const u = await requireVerified(), row = await ownRecord(u.profile_id);
  const photos = await sql`select id from profile_photos where profile_id = ${u.profile_id} order by is_primary desc, created_at`;
  const history = await sql`select kind, outcome, note, created_at from profile_verifications where profile_id = ${u.profile_id} order by created_at desc limit 8`;
  const id = history.find((h) => h.kind === "identity")?.outcome === "verified", draft = ["draft", "changes_requested", "rejected"].includes(u.profile_status);
  const words: Record<string, string> = { submitted: "sent for review", approved: "approved", rejected: "not approved", changes_requested: "change requested", verified: "verified", revoked: "no longer verified" };
  return (
    <>
      <PageHead title="My profile" lead={`Member ID ${u.display_id}`}>{draft && <Link href="/onboarding/review" className="btn btn-primary">Review and send</Link>}<Link href="/dashboard/privacy" className="btn btn-line">Who sees what</Link></PageHead>
      {u.profile_status === "pending" && <div className="mb-6"><Notice>Your profile is in review. You can still make changes.</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_19rem]">
        <div className="space-y-6">{SECTION_KEYS.map((k) => <section key={k} className="panel p-6"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-2xl text-burgundy">{SECTIONS[k].title}</h2><Link className="btn btn-line btn-sm" href={`/dashboard/profile/edit/${k}`}>Edit<span className="sr-only"> {SECTIONS[k].title}</span></Link></div><Summary section={k} row={row} /></section>)}</div>
        <div className="space-y-6">
          <section className="panel p-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-2xl text-burgundy">Photos</h2><Link href="/dashboard/profile/edit/photos" className="link">Manage</Link></div><div className="grid grid-cols-2 gap-2">{photos.map((p) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={p.id} src={`/api/photos/${p.id}?size=thumb`} alt="Your photo" className="aspect-[4/5] w-full rounded-lg object-cover" />)}</div>{!photos.length && <p className="text-muted">No photos yet</p>}</section>
          <section className="panel p-5"><h2 className="text-2xl text-burgundy">Checks</h2><ul className="mt-3 space-y-2">{[["Phone confirmed", true], ["Email confirmed", true], ["Profile reviewed", u.profile_status === "approved"], ["Identity verified", id]].map(([l, ok]) => <li key={String(l)} className="flex items-center justify-between gap-3">{l}<span className={`tag ${ok ? "tag-good" : ""}`}>{ok ? <><ShieldCheck size={14} aria-hidden="true" />Done</> : l === "Identity verified" ? "Optional" : "Not yet"}</span></li>)}</ul></section>
          <section className="panel p-5"><h2 className="text-2xl text-burgundy">Review history</h2><ol className="mt-3 space-y-3">{history.map((h, i) => <li key={i}><p className="font-medium">{h.kind === "photo" ? "Photo" : h.kind === "identity" ? "Identity" : "Profile"} {words[h.outcome]}</p>{h.note && <p>{h.note}</p>}<p className="text-sm text-muted">{date(h.created_at)}</p></li>)}{!history.length && <li className="text-muted">Nothing yet</li>}</ol></section>
        </div>
      </div>
    </>
  );
}
