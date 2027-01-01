import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoManager, type Photo } from "@/components/photo-manager";
import { SectionForm } from "@/components/section-form";
import { PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { ownRecord } from "@/lib/members";
import { isSection, key, SECTION_KEYS, SECTIONS, type Field } from "@/lib/sections";
import { requireVerified } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section: s } = await params, u = await requireVerified();
  if (!isSection(s) && s !== "photos") notFound();
  const row = await ownRecord(u.profile_id), photos = s === "photos" ? await sql<Photo[]>`select id, is_primary, status from profile_photos where profile_id = ${u.profile_id} order by is_primary desc, created_at` : [];
  return (
    <>
      <PageHead title="Edit profile" lead={isSection(s) ? SECTIONS[s].lead : "New photos are checked before members see them."} />
      <nav aria-label="Profile sections" className="mb-7 flex gap-2 overflow-x-auto pb-2">{[...SECTION_KEYS, "photos"].map((k) => <Link key={k} href={`/dashboard/profile/edit/${k}`} aria-current={k === s ? "page" : undefined} className={`btn btn-sm shrink-0 ${k === s ? "btn-primary" : "btn-line"}`}>{isSection(k) ? SECTIONS[k].title : "Photos"}</Link>)}</nav>
      {isSection(s) ? <div className="panel p-5 sm:p-8"><SectionForm key={s} section={s} mode="edit" fields={SECTIONS[s].fields as Field[]} values={Object.fromEntries((SECTIONS[s].fields as Field[]).map((f) => [f.name, row[key(f)]]))} /></div> : <PhotoManager photos={[...photos]} privacy={row.photo_privacy} />}
    </>
  );
}
