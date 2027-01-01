import "server-only";
import { cache } from "react";
import { sql } from "./db";
import { ageFrom, publicName } from "./format";
import { rank, score, type Match, type Prefs, type Side, type Weight } from "./match";
import { ALL_FIELDS, completionOf, key } from "./sections";
import type { User } from "./session";

/** A member's own full record. Preference columns are prefixed with pref_. */
export const ownRecord = cache(async (profileId: string): Promise<Record<string, any>> => {
  const [r] = await sql`
    select p.*, to_char(p.date_of_birth,'YYYY-MM-DD') as date_of_birth, e.qualification, e.institution, c.occupation, c.company, c.employment_country, c.monthly_income,
      f.father_occupation, f.mother_occupation, f.siblings, f.family_type, f.family_background,
      l.food, l.smoking, l.drinking, l.languages, l.hobbies, l.interests, l.outlook, to_jsonb(pp) as prefs,
      (select count(*)::int from profile_photos ph where ph.profile_id = p.id) as photo_count
    from user_profiles p left join education_details e on e.profile_id = p.id left join career_details c on c.profile_id = p.id
    left join family_details f on f.profile_id = p.id left join lifestyle_details l on l.profile_id = p.id left join partner_preferences pp on pp.profile_id = p.id
    where p.id = ${profileId}`;
  const { prefs, ...row } = r as Record<string, any>;
  for (const x of ALL_FIELDS) if (x.table === "partner_preferences") row[key(x)] = prefs?.[x.name] ?? null;
  return row;
});
export async function refreshCompletion(profileId: string) {
  const [r] = await sql`select count(*)::int as n from profile_photos where profile_id = ${profileId}`;
  const row = await loadFresh(profileId);
  const c = completionOf(row, r.n > 0);
  await sql`update user_profiles set completion = ${c} where id = ${profileId}`;
  return c;
}
async function loadFresh(id: string) {
  const row: Record<string, unknown> = {};
  for (const t of ["user_profiles", "education_details", "career_details", "family_details", "lifestyle_details", "partner_preferences"] as const) {
    const [r] = await sql`select * from ${sql(t)} where ${sql(t === "user_profiles" ? "id" : "profile_id")} = ${id}`;
    for (const x of ALL_FIELDS) if (x.table === t) row[key(x)] = r?.[x.name] ?? null;
  }
  return row;
}

export const weights = cache(() => sql<Weight[]>`select criterion, label, weight from match_weights order by sort`);

/** What another member is allowed to see on a card. Real names and photo ids are filtered here, on the server. */
export type Card = {
  id: string; displayId: string; name: string; age: number; height: number | null; qualification: string | null; occupation: string | null; city: string | null; country: string | null;
  religion: string | null; marital: string | null; photoId: string | null; photoNote: "private" | "none" | null; idVerified: boolean; shortlisted: boolean;
  sent: string | null; received: string | null; match: Match; order: number; isNew: boolean;
};
const num = (v: any) => (v === null || v === undefined ? null : Number(v));
const arr = (v: any): string[] => v ?? [];
const side = (r: any): Side => ({ age: ageFrom(r.date_of_birth), height_cm: r.height_cm, country: r.country, city: r.city, qualification: r.qualification, occupation: r.occupation,
  religion: r.religion, marital_status: r.marital_status, food: r.food, smoking: r.smoking, drinking: r.drinking, outlook: arr(r.outlook) });
const prefs = (r: any, pre = "pref_"): Prefs => ({ age_min: num(r[pre + "age_min"]), age_max: num(r[pre + "age_max"]), height_min: num(r[pre + "height_min"]), height_max: num(r[pre + "height_max"]),
  countries: arr(r[pre + "countries"]), cities: arr(r[pre + "cities"]), education: arr(r[pre + "education"]), occupations: arr(r[pre + "occupations"]),
  religions: arr(r[pre + "religions"]), marital_statuses: arr(r[pre + "marital_statuses"]), outlook: arr(r[pre + "outlook"]) });

export type Filters = { q?: string; ageMin?: number; ageMax?: number; country?: string; city?: string; religion?: string; marital?: string;
  heightMin?: number; heightMax?: number; education?: string; occupation?: string; food?: string; motherTongue?: string; withPhoto?: boolean; idVerified?: boolean };
type Opts = { filters?: Filters; ids?: string[]; limit?: number; anyVisibility?: boolean };

/** Every query that returns other members goes through here, so blocking, approval and privacy apply everywhere. */
export async function findMembers(me: User, o: Opts = {}): Promise<Card[]> {
  if (o.ids && !o.ids.length) return [];
  const x = o.filters ?? {};
  const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await sql`
    select p.id, p.display_id, u.full_name, p.name_visibility, p.date_of_birth, p.height_cm, p.country, p.city, p.religion, p.marital_status, p.photo_privacy, p.approved_at,
      e.qualification, c.occupation, l.food, l.smoking, l.drinking, l.outlook,
      pp.age_min as pref_age_min, pp.age_max as pref_age_max, pp.height_min as pref_height_min, pp.height_max as pref_height_max, pp.countries as pref_countries, pp.cities as pref_cities,
      pp.education as pref_education, pp.occupations as pref_occupations, pp.religions as pref_religions, pp.marital_statuses as pref_marital_statuses, pp.outlook as pref_outlook,
      ph.id as photo_id, s.status as sent, r.status as received,
      exists (select 1 from shortlisted_profiles sh where sh.profile_id = ${me.profile_id} and sh.target_id = p.id) as shortlisted,
      coalesce((select v.outcome = 'verified' from profile_verifications v where v.profile_id = p.id and v.kind = 'identity' order by v.created_at desc limit 1), false) as id_verified,
      coalesce((select max(mp.visibility_boost) from memberships m join membership_plans mp on mp.code = m.plan_code where m.user_id = u.id and m.status = 'active' and m.ends_at > now()), 0) as boost
    from user_profiles p join users u on u.id = p.user_id
    left join education_details e on e.profile_id = p.id left join career_details c on c.profile_id = p.id
    left join lifestyle_details l on l.profile_id = p.id left join partner_preferences pp on pp.profile_id = p.id
    left join profile_photos ph on ph.profile_id = p.id and ph.is_primary and ph.status = 'approved'
    left join interests s on s.from_profile = ${me.profile_id} and s.to_profile = p.id
    left join interests r on r.from_profile = p.id and r.to_profile = ${me.profile_id}
    where p.status = 'approved' and u.status = 'active' and p.id <> ${me.profile_id} and p.gender <> ${me.gender}
      and not exists (select 1 from blocked_users b where (b.blocker_id = ${me.profile_id} and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = ${me.profile_id}))
      ${o.anyVisibility ? sql`` : sql`and p.searchable`}
      ${o.ids ? sql`and p.id in ${sql(o.ids)}` : sql``}
      ${x.q ? sql`and (p.display_id ilike ${like(x.q)} or p.city ilike ${like(x.q)} or c.occupation ilike ${like(x.q)} or e.qualification ilike ${like(x.q)} or (p.name_visibility <> 'id' and split_part(u.full_name,' ',1) ilike ${like(x.q)}))` : sql``}
      ${x.ageMin ? sql`and p.date_of_birth <= current_date - make_interval(years => ${x.ageMin})` : sql``}
      ${x.ageMax ? sql`and p.date_of_birth > current_date - make_interval(years => ${x.ageMax + 1})` : sql``}
      ${x.country ? sql`and p.country = ${x.country}` : sql``}
      ${x.city ? sql`and p.city ilike ${like(x.city)}` : sql``}
      ${x.religion ? sql`and p.religion = ${x.religion}` : sql``}
      ${x.marital ? sql`and p.marital_status = ${x.marital}` : sql``}
      ${x.heightMin ? sql`and p.height_cm >= ${x.heightMin}` : sql``}
      ${x.heightMax ? sql`and p.height_cm <= ${x.heightMax}` : sql``}
      ${x.education ? sql`and e.qualification = ${x.education}` : sql``}
      ${x.occupation ? sql`and c.occupation = ${x.occupation}` : sql``}
      ${x.food ? sql`and l.food = ${x.food}` : sql``}
      ${x.motherTongue ? sql`and p.mother_tongue = ${x.motherTongue}` : sql``}
      ${x.withPhoto ? sql`and ph.id is not null and p.photo_privacy = 'members'` : sql``}
      ${x.idVerified ? sql`and (select v.outcome from profile_verifications v where v.profile_id = p.id and v.kind = 'identity' order by v.created_at desc limit 1) = 'verified'` : sql``}
    order by boost desc, p.approved_at desc limit 500`;
  const [mine, w] = await Promise.all([ownRecord(me.profile_id), weights()]);
  const meSide = side(mine), mePrefs = prefs(mine);
  const cards = rows.map((r): Card => {
    const match = score(meSide, side(r), mePrefs, w), back = score(side(r), meSide, prefs(r), w);
    const accepted = r.sent === "accepted" || r.received === "accepted";
    const open = r.photo_privacy === "members" || (r.photo_privacy === "accepted" && accepted);
    return { id: r.id, displayId: r.display_id, name: publicName(r as never), age: ageFrom(r.date_of_birth), height: r.height_cm, qualification: r.qualification, occupation: r.occupation,
      city: r.city, country: r.country, religion: r.religion, marital: r.marital_status, photoId: open ? r.photo_id : null, photoNote: r.photo_id ? (open ? null : "private") : "none",
      idVerified: r.id_verified, shortlisted: r.shortlisted, sent: r.sent, received: r.received, match, order: rank(match, back, Number(r.boost) * 4),
      isNew: Date.now() - new Date(r.approved_at).getTime() < 7 * 864e5 };
  });
  if (o.ids) { const at = new Map(o.ids.map((id, i) => [id, i])); return cards.sort((a, b) => at.get(a.id)! - at.get(b.id)!); }
  return cards.sort((a, b) => b.order - a.order).slice(0, o.limit ?? 500);
}
export const recommended = async (me: User, limit = 24) =>
  (await findMembers(me)).filter((c) => !c.sent && !c.received && (c.match.percent ?? 0) >= 50).slice(0, limit);

export async function canSeePhotos(viewer: User, ownerProfile: string) {
  if (viewer.profile_id === ownerProfile) return true;
  if (viewer.profile_status !== "approved") return false;
  const [r] = await sql`
    select p.photo_privacy, exists (select 1 from interests i where i.status = 'accepted' and ((i.from_profile = p.id and i.to_profile = ${viewer.profile_id}) or (i.to_profile = p.id and i.from_profile = ${viewer.profile_id}))) as accepted
    from user_profiles p join users u on u.id = p.user_id
    where p.id = ${ownerProfile} and p.status = 'approved' and u.status = 'active' and p.gender <> ${viewer.gender}
      and not exists (select 1 from blocked_users b where (b.blocker_id = p.id and b.blocked_id = ${viewer.profile_id}) or (b.blocked_id = p.id and b.blocker_id = ${viewer.profile_id}))`;
  return Boolean(r && (r.photo_privacy === "members" || (r.photo_privacy === "accepted" && r.accepted)));
}
