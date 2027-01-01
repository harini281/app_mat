import Link from "next/link";
import { redirect } from "next/navigation";
import { Grid, MemberCard } from "@/components/member-card";
import { Empty, PageHead } from "@/components/ui";
import { membershipOf } from "@/lib/billing";
import { findMembers, type Filters } from "@/lib/members";
import { COUNTRIES, EDUCATION, MARITAL, OCCUPATIONS, RELIGIONS } from "@/lib/sections";
import { requireVerified } from "@/lib/session";

const int = (v?: string) => { const n = Number(v); return v && Number.isInteger(n) && n > 0 && n < 300 ? n : undefined; };
const PAGE = 12;
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams, u = await requireVerified();
  if (u.profile_status !== "approved") redirect("/dashboard");
  const plan = await membershipOf(u.id), t = (k: string) => (typeof q[k] === "string" ? q[k].trim().slice(0, 60) : "") || undefined;
  const f: Filters = { q: t("q"), ageMin: int(q.ageMin), ageMax: int(q.ageMax), country: t("country"), city: t("city"), religion: t("religion"), marital: t("marital") };
  // Advanced filters are checked here, so adding them to the address bar does nothing on the Free plan.
  if (plan.advanced_search) Object.assign(f, { heightMin: int(q.heightMin), heightMax: int(q.heightMax), education: t("education"), occupation: t("occupation"), food: t("food"), motherTongue: t("motherTongue"), withPhoto: q.withPhoto === "1", idVerified: q.idVerified === "1" });
  const all = await findMembers(u, { filters: f }), page = Math.max(1, int(q.page) ?? 1), shown = all.slice((page - 1) * PAGE, page * PAGE), pages = Math.ceil(all.length / PAGE);
  const Sel = ({ name, label, options }: { name: string; label: string; options: string[] }) => <div><label className="label" htmlFor={`q-${name}`}>{label}</label><select id={`q-${name}`} name={name} defaultValue={q[name] ?? ""} className="field"><option value="">Any</option>{options.map((o) => <option key={o}>{o}</option>)}</select></div>;
  const Txt = ({ name, label, num }: { name: string; label: string; num?: boolean }) => <div><label className="label" htmlFor={`q-${name}`}>{label}</label><input id={`q-${name}`} name={name} defaultValue={q[name] ?? ""} inputMode={num ? "numeric" : undefined} className="field" /></div>;
  const link = (p: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)), page: String(p) })}`;
  return (
    <>
      <PageHead title="Find matches" lead={`${all.length} ${all.length === 1 ? "member fits" : "members fit"} this search, closest match first.`} />
      <form method="get" className="panel mb-8 p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"><div className="col-span-2"><Txt name="q" label="Member ID, city, work or education" /></div><Txt name="ageMin" label="Age from" num /><Txt name="ageMax" label="Age to" num /><Sel name="country" label="Country" options={COUNTRIES} /><Txt name="city" label="City" /><Sel name="religion" label="Religion" options={RELIGIONS} /><Sel name="marital" label="Marital status" options={MARITAL} /></div>
        <details className="mt-5 border-t border-line pt-4" open={plan.advanced_search && Boolean(q.education || q.occupation || q.heightMin || q.heightMax || q.withPhoto || q.idVerified || q.food || q.motherTongue)}><summary className="link list-none">Advanced filters</summary>
          {plan.advanced_search ? <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Txt name="heightMin" label="Height from (cm)" num /><Txt name="heightMax" label="Height to (cm)" num /><Sel name="education" label="Education" options={EDUCATION} /><Sel name="occupation" label="Field of work" options={OCCUPATIONS} /><Sel name="food" label="Food" options={["Vegetarian", "Vegan", "Eggs but no meat", "Everything", "Halal", "No beef", "No pork"]} /><Sel name="motherTongue" label="Mother tongue" options={["Tamil", "Sinhala", "English", "Malay", "Other"]} /><label className="flex items-center gap-3 self-end pb-3"><input type="checkbox" name="withPhoto" value="1" defaultChecked={q.withPhoto === "1"} className="check !mt-0" />Photo visible to me</label><label className="flex items-center gap-3 self-end pb-3"><input type="checkbox" name="idVerified" value="1" defaultChecked={q.idVerified === "1"} className="check !mt-0" />ID verified only</label></div>
            : <p className="mt-3">Search by height, education, work, food, language and ID verification with <Link href="/dashboard/membership" className="link">Premium or Elite</Link>.</p>}</details>
        <div className="mt-5 flex gap-3"><button className="btn btn-primary">Search</button><Link href="/dashboard/matches" className="btn btn-quiet">Clear</Link></div>
      </form>
      {shown.length ? <Grid>{shown.map((c) => <MemberCard key={c.id} c={c} />)}</Grid> : <Empty title="No one fits all of that yet">Try removing a filter or widening the age range. New members join after each review.</Empty>}
      {pages > 1 && <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4">{page > 1 && <Link href={link(page - 1)} className="btn btn-line btn-sm">Previous</Link>}<span className="num">Page {page} of {pages}</span>{page < pages && <Link href={link(page + 1)} className="btn btn-line btn-sm">Next</Link>}</nav>}
    </>
  );
}
