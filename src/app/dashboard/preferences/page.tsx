import { SectionForm } from "@/components/section-form";
import { PageHead } from "@/components/ui";
import { ownRecord, weights } from "@/lib/members";
import { key, SECTIONS, type Field } from "@/lib/sections";
import { requireVerified } from "@/lib/session";
export default async function Page() {
  const u = await requireVerified(), row = await ownRecord(u.profile_id), fields = SECTIONS.preferences.fields as Field[], w = await weights();
  const total = w.reduce((n, x) => n + x.weight, 0);
  return <><PageHead title="Partner preferences" lead="Your matches update as soon as you save. Anything left blank is ignored." />
    <div className="panel p-5 sm:p-8"><SectionForm section="preferences" mode="edit" fields={fields} values={Object.fromEntries(fields.map((f) => [f.name, row[key(f)]]))} /></div>
    <section className="mt-8"><h2 className="text-2xl text-burgundy">How the percentage is worked out</h2><p className="mt-2 max-w-2xl text-muted">Each preference you set counts for a share of the total. When all are set, the shares are:</p><ul className="mt-4 flex flex-wrap gap-2">{w.filter((x) => x.weight).map((x) => <li key={x.criterion} className="tag">{x.label} {Math.round((x.weight / total) * 100)}%</li>)}</ul></section></>;
}
