/** Match scoring. Pure functions, no database, covered by unit tests. */
export type Side = {
  age: number; height_cm: number | null; country: string | null; city: string | null; qualification: string | null; occupation: string | null;
  religion: string | null; marital_status: string | null; food: string | null; smoking: string | null; drinking: string | null; outlook: string[];
};
export type Prefs = {
  age_min: number | null; age_max: number | null; height_min: number | null; height_max: number | null; countries: string[]; cities: string[];
  education: string[]; occupations: string[]; religions: string[]; marital_statuses: string[]; outlook: string[];
};
export type Weight = { criterion: string; label: string; weight: number };
export type Line = { criterion: string; label: string; score: number; note: string };
export type Match = { percent: number | null; matches: Line[]; differences: Line[]; unknown: string[] };

const clamp = (n: number) => Math.max(0, Math.min(1, n));
function range(v: number, min: number | null, max: number | null, slack: number) {
  const off = min !== null && v < min ? min - v : max !== null && v > max ? v - max : 0;
  return clamp(1 - off / slack);
}
const has = (list: string[], v: string) => list.some((x) => x.toLowerCase() === v.trim().toLowerCase());
type Result = { score: number; note: string } | "unknown" | null; // null: no preference set, so it is not counted

const rules: Record<string, (me: Side, them: Side, p: Prefs) => Result> = {
  age: (_, t, p) => p.age_min === null && p.age_max === null ? null : { score: range(t.age, p.age_min, p.age_max, 6), note: `${t.age} years old` },
  height: (_, t, p) => p.height_min === null && p.height_max === null ? null : t.height_cm === null ? "unknown" : { score: range(t.height_cm, p.height_min, p.height_max, 15), note: `${t.height_cm} cm tall` },
  location: (_, t, p) => {
    if (!p.countries.length && !p.cities.length) return null;
    if (!t.country) return "unknown";
    const country = p.countries.length ? has(p.countries, t.country) : null;
    const city = p.cities.length ? Boolean(t.city && has(p.cities, t.city)) : null;
    const score = city === null ? Number(country) : city ? 1 : country ? 0.5 : country === null ? 0.25 : 0;
    return { score, note: `Lives in ${[t.city, t.country].filter(Boolean).join(", ")}` };
  },
  education: (_, t, p) => listed(p.education, t.qualification, (v) => v),
  occupation: (_, t, p) => listed(p.occupations, t.occupation, (v) => v),
  religion: (_, t, p) => listed(p.religions, t.religion, (v) => v),
  marital_status: (_, t, p) => listed(p.marital_statuses, t.marital_status, (v) => v),
  lifestyle: (m, t) => {
    const pairs = [[m.food, t.food, "food"], [m.smoking, t.smoking, "smoking"], [m.drinking, t.drinking, "drinking"]] as const;
    const mine = pairs.filter(([a]) => a);
    if (!mine.length) return null;
    const known = mine.filter(([, b]) => b);
    if (!known.length) return "unknown";
    const same = known.filter(([a, b]) => a === b);
    const names = same.map((x) => x[2]);
    return { score: same.length / known.length, note: names.length ? `Same habits for ${names.join(" and ")}` : "Different day to day habits" };
  },
  expectations: (_, t, p) => {
    if (!p.outlook.length) return null;
    if (!t.outlook.length) return "unknown";
    const shared = p.outlook.filter((x) => t.outlook.includes(x));
    return { score: shared.length / p.outlook.length, note: shared.length ? shared.join(", ") : "No shared outlook chosen" };
  },
};
function listed(wanted: string[], value: string | null, note: (v: string) => string): Result {
  if (!wanted.length) return null;
  if (!value) return "unknown";
  return { score: has(wanted, value) ? 1 : 0, note: note(value) };
}

/** Scores one person against another's stated preferences. Criteria with no preference are left out of the total. */
export function score(me: Side, them: Side, prefs: Prefs, weights: Weight[]): Match {
  let total = 0, got = 0;
  const lines: Line[] = [], unknown: string[] = [];
  for (const w of weights) {
    const r = rules[w.criterion]?.(me, them, prefs);
    if (!r || w.weight <= 0) continue;
    if (r === "unknown") { unknown.push(w.label); continue; }
    total += w.weight; got += w.weight * r.score;
    lines.push({ criterion: w.criterion, label: w.label, score: r.score, note: r.note });
  }
  return {
    percent: total ? Math.round((got / total) * 100) : null,
    matches: lines.filter((l) => l.score >= 0.75), differences: lines.filter((l) => l.score < 0.75), unknown,
  };
}
/** Order of recommendations: mostly what you asked for, partly whether you suit what they asked for. */
export const rank = (mine: Match, theirs: Match, boost: number) => (mine.percent ?? 50) * 0.7 + (theirs.percent ?? 50) * 0.3 + boost;
