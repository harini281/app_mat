import { z } from "zod";
import { ageFrom, height } from "./format";

const same = (xs: string[]) => xs.map((v) => ({ value: v, label: v }));
export const RELIGIONS = ["Hindu", "Buddhist", "Roman Catholic", "Christian", "Muslim", "Other", "No religion"];
export const MARITAL = ["Never married", "Divorced", "Widowed", "Separated", "Annulled"];
export const EDUCATION = ["School leaving certificate", "Diploma", "Professional qualification", "Bachelor's degree", "Master's degree", "Doctorate"];
export const OCCUPATIONS = ["Accounting and finance", "Agriculture", "Armed forces and police", "Arts and media", "Business owner", "Education",
  "Engineering", "Government service", "Healthcare", "Hospitality and travel", "IT and software", "Law", "Sales and marketing", "Skilled trade", "Student", "Not working", "Other"];
export const COUNTRIES = ["Sri Lanka", "Australia", "Canada", "France", "Germany", "India", "Italy", "Japan", "Kuwait", "Malaysia", "Maldives", "New Zealand",
  "Norway", "Oman", "Qatar", "Saudi Arabia", "Singapore", "South Korea", "Switzerland", "United Arab Emirates", "United Kingdom", "United States", "Other"];
export const CITIES = ["Colombo", "Kandy", "Jaffna", "Galle", "Negombo", "Batticaloa", "Trincomalee", "Matara", "Kurunegala", "Anuradhapura", "Ratnapura",
  "Badulla", "Nuwara Eliya", "Gampaha", "Kalutara", "Vavuniya", "Hatton", "Kegalle", "Hambantota", "Puttalam", "Ampara", "Mannar"];
const LANGUAGES = ["Tamil", "Sinhala", "English", "Hindi", "Malayalam", "Arabic", "French", "German", "Japanese", "Malay"];
const FOOD = ["Vegetarian", "Vegan", "Eggs but no meat", "Everything", "Halal", "No beef", "No pork"];
const HABIT = ["Never", "Occasionally", "Regularly"];
const OUTLOOK = ["Family comes first", "Career focused", "Open to relocating", "Wants children", "Traditional", "Modern", "Religious", "Easygoing", "Loves to travel", "Homebody"];
const HOBBIES = ["Cooking", "Reading", "Cricket", "Gardening", "Photography", "Music", "Dancing", "Fitness", "Painting", "Gaming", "Hiking", "Writing"];
const INTERESTS = ["Travel", "Film", "Technology", "Food", "Nature", "Volunteering", "Business", "History", "Fashion", "Spirituality", "Sports", "Current affairs"];

export type Opt = { value: string; label: string };
export type Field = {
  name: string; label: string; table: Table; required?: boolean; hint?: string; options?: Opt[]; max?: number; wide?: boolean; sensitive?: boolean;
  type: "text" | "select" | "chips" | "date" | "number" | "textarea" | "suggest";
};
export type Table = "user_profiles" | "education_details" | "career_details" | "family_details" | "lifestyle_details" | "partner_preferences";
const heights: Opt[] = Array.from({ length: 81 }, (_, i) => 130 + i).map((v) => ({ value: String(v), label: height(v) }));
const ages: Opt[] = Array.from({ length: 63 }, (_, i) => String(18 + i)).map((v) => ({ value: v, label: v }));

const f = (table: Table) => (name: string, label: string, type: Field["type"], rest: Partial<Field> = {}): Field => ({ table, name, label, type, ...rest });
const p = f("user_profiles"), ed = f("education_details"), ca = f("career_details"), fa = f("family_details"), li = f("lifestyle_details"), pp = f("partner_preferences");

export const SECTIONS = {
  personal: {
    step: 2, title: "Personal information", lead: "The basics families ask about first.",
    fields: [
      p("gender", "Gender", "select", { required: true, options: [{ value: "female", label: "Female" }, { value: "male", label: "Male" }] }),
      p("date_of_birth", "Date of birth", "date", { required: true, hint: "Members see your age, never your birth date." }),
      p("height_cm", "Height", "select", { required: true, options: heights }),
      p("marital_status", "Marital status", "select", { required: true, options: same(MARITAL) }),
      p("religion", "Religion", "select", { required: true, options: same(RELIGIONS), sensitive: true }),
      p("community", "Community", "text", { max: 60, hint: "Optional. Leave it blank if it does not matter to you.", sensitive: true }),
      p("mother_tongue", "Mother tongue", "select", { required: true, options: same([...LANGUAGES, "Other"]) }),
      p("nationality", "Nationality", "text", { required: true, max: 60 }),
      p("country", "Country you live in", "select", { required: true, options: same(COUNTRIES) }),
      p("city", "City or town", "suggest", { required: true, max: 60, options: same(CITIES) }),
      p("about", "About you", "textarea", { max: 1500, wide: true, hint: "A few sentences in your own words. Leave out phone numbers and addresses." }),
    ],
  },
  career: {
    step: 3, title: "Education and career", lead: "What you studied and what you do now.",
    fields: [
      ed("qualification", "Highest qualification", "select", { required: true, options: same(EDUCATION) }),
      ed("institution", "Institution", "text", { max: 120, hint: "Optional" }),
      ca("occupation", "Field of work", "select", { required: true, options: same(OCCUPATIONS) }),
      ca("company", "Company or business", "text", { max: 120, hint: "Optional. Shown only after you accept an interest." }),
      ca("employment_country", "Country you work in", "select", { options: same(COUNTRIES) }),
      ca("monthly_income", "Monthly income in rupees", "number", { hint: "Optional. Hidden unless you choose to show it.", sensitive: true }),
    ],
  },
  family: {
    step: 4, title: "Family", lead: "A little about the people around you.",
    fields: [
      fa("father_occupation", "Father's occupation", "text", { max: 80 }),
      fa("mother_occupation", "Mother's occupation", "text", { max: 80 }),
      fa("siblings", "Number of siblings", "number", { required: true }),
      fa("family_type", "Family type", "select", { required: true, options: same(["Nuclear family", "Extended family", "Single parent family", "Other"]) }),
      fa("family_background", "Family background", "textarea", { max: 1000, wide: true, hint: "Hometown, traditions, anything a partner's family would like to know." }),
    ],
  },
  lifestyle: {
    step: 5, title: "Lifestyle", lead: "How you live day to day.",
    fields: [
      li("food", "Food preference", "select", { required: true, options: same(FOOD) }),
      li("smoking", "Smoking", "select", { options: same(HABIT) }),
      li("drinking", "Drinking", "select", { options: same(HABIT) }),
      li("languages", "Languages you speak", "chips", { required: true, options: same(LANGUAGES), wide: true }),
      li("hobbies", "Hobbies", "chips", { options: same(HOBBIES), wide: true }),
      li("interests", "Interests", "chips", { options: same(INTERESTS), wide: true }),
      li("outlook", "What describes you", "chips", { options: same(OUTLOOK), wide: true }),
    ],
  },
  preferences: {
    step: 6, title: "Partner preferences", lead: "Leave anything blank if it does not matter. You can change these at any time.",
    fields: [
      pp("age_min", "Youngest age", "select", { required: true, options: ages }),
      pp("age_max", "Oldest age", "select", { required: true, options: ages }),
      pp("height_min", "Shortest height", "select", { options: heights }),
      pp("height_max", "Tallest height", "select", { options: heights }),
      pp("religions", "Religion", "chips", { options: same(RELIGIONS), wide: true }),
      pp("marital_statuses", "Marital status", "chips", { options: same(MARITAL), wide: true }),
      pp("countries", "Living in", "chips", { options: same(COUNTRIES), wide: true }),
      pp("cities", "Preferred cities", "chips", { options: same(CITIES), wide: true }),
      pp("education", "Education", "chips", { options: same(EDUCATION), wide: true }),
      pp("occupations", "Field of work", "chips", { options: same(OCCUPATIONS), wide: true }),
      pp("outlook", "Outlook", "chips", { options: same(OUTLOOK), wide: true }),
      pp("expectations", "Anything else", "textarea", { max: 1000, wide: true, hint: "Members read this on your profile. It does not change your match percentage." }),
    ],
  },
} satisfies Record<string, { step: number; title: string; lead: string; fields: Field[] }>;

export type SectionKey = keyof typeof SECTIONS;
export const SECTION_KEYS = Object.keys(SECTIONS) as SectionKey[];
export const isSection = (s: string): s is SectionKey => s in SECTIONS;
export const ALL_FIELDS: Field[] = SECTION_KEYS.flatMap((k) => SECTIONS[k].fields as Field[]);
/** Changing one of these on an approved profile sends it back for review. */
export const IDENTITY_FIELDS = ["gender", "date_of_birth", "marital_status"];

const noContact = (v: string) => !/(\+?\d[\s\-.]?){8,}|[\w.+-]+@[\w-]+\.\w+|https?:\/\/|www\./i.test(v);

function fieldSchema(x: Field, strict: boolean): z.ZodType {
  const need = strict && x.required;
  const req = x.type === "chips" ? "Choose at least one" : x.type === "text" || x.type === "suggest" || x.type === "number" || x.type === "textarea" ? "Fill this in" : "Choose an option";
  const allowed = new Set(x.options?.map((o) => o.value));
  if (x.type === "chips") return z.array(z.string()).max(30).transform((a) => [...new Set(a)].filter((v) => allowed.has(v))).refine((a) => !need || a.length > 0, req);
  const text = z.string().trim().transform((v) => v || null).refine((v) => !need || v !== null, req);
  if (x.type === "select") {
    const s = text.refine((v) => v === null || allowed.has(v), "Choose an option from the list");
    return /^(height|age)_/.test(x.name) ? s.transform((v) => (v === null ? null : Number(v))) : s;
  }
  if (x.type === "number") {
    const top = x.name === "siblings" ? 20 : 99_999_999;
    return text.transform((v) => (v === null ? null : Number(v.replace(/,/g, "")))).refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= top && (x.name !== "siblings" || Number.isInteger(v))), `Enter a number from 0 to ${top.toLocaleString("en")}`);
  }
  if (x.type === "date")
    return text.refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "Enter a full date")
      .refine((v) => v === null || ageFrom(v) >= 18, "You must be 18 or older to join")
      .refine((v) => v === null || ageFrom(v) <= 90, "Check the year");
  return text.refine((v) => v === null || v.length <= (x.max ?? 200), `Keep this under ${x.max ?? 200} characters`)
    .refine((v) => v === null || noContact(v), "Leave out phone numbers, emails and links. You can share them in chat once you connect.");
}

export function parseSection(key: SectionKey, form: FormData, strict: boolean) {
  const fields = SECTIONS[key].fields as Field[];
  const raw = Object.fromEntries(fields.map((x) => [x.name, x.type === "chips" ? form.getAll(x.name).map(String) : String(form.get(x.name) ?? "")]));
  const schema = z.object(Object.fromEntries(fields.map((x) => [x.name, fieldSchema(x, strict)])));
  const r = schema.safeParse(raw);
  const errors: Record<string, string> = {};
  if (!r.success) for (const i of r.error.issues) errors[String(i.path[0])] ??= i.message;
  const d = (r.data ?? {}) as Record<string, unknown>;
  if (r.success && key === "preferences") {
    if (d.age_min && d.age_max && Number(d.age_min) > Number(d.age_max)) errors.age_max = "This must be the same as or above the youngest age";
    if (d.height_min && d.height_max && Number(d.height_min) > Number(d.height_max)) errors.height_max = "This must be the same as or above the shortest height";
  }
  return { data: d, errors, ok: Object.keys(errors).length === 0 };
}

const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v !== null && v !== undefined && v !== "");
/** Required answers carry most of the weight; optional ones top it up. A photo counts for ten points. */
export function completionOf(row: Record<string, unknown>, hasPhoto: boolean) {
  const req = ALL_FIELDS.filter((x) => x.required), opt = ALL_FIELDS.filter((x) => !x.required);
  const got = (xs: Field[]) => xs.filter((x) => filled(row[key(x)])).length / xs.length;
  return Math.round(got(req) * 70 + got(opt) * 20 + (hasPhoto ? 10 : 0));
}
/** lifestyle.outlook and preferences.outlook share a column name, so merged rows use prefixed keys for preferences. */
export const key = (x: Field) => (x.table === "partner_preferences" ? `pref_${x.name}` : x.name);
export const missingIn = (k: SectionKey, row: Record<string, unknown>) =>
  (SECTIONS[k].fields as Field[]).filter((x) => x.required && !filled(row[key(x)])).map((x) => x.label);
