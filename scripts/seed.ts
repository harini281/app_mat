import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { sql } from "../src/lib/db";
import { isSupabase } from "../src/lib/db-url";
import { isDev } from "../src/lib/env";
import { hashPassword } from "../src/lib/security";
import { completionOf } from "../src/lib/sections";

// Development only. Every row is marked as a sample, and the script refuses to run anywhere else.
if (!isDev || process.env.NODE_ENV === "production" || process.env.SUPABASE_URL || isSupabase(process.env.DATABASE_URL ?? "")) { console.error("Sample data is for local development only."); process.exit(1); }
if ((await sql`select 1 from users where is_sample limit 1`).length) { console.log("Sample members already exist."); process.exit(0); }

const F = ["Anjali", "Dilani", "Kavya", "Nadeesha", "Priya", "Sanduni", "Tharani", "Fathima", "Ishara", "Meera", "Nirosha", "Shalini"], M = ["Arjun", "Chathura", "Dinesh", "Kasun", "Mohamed", "Nuwan", "Pradeep", "Ruwan", "Sanjay", "Thivanka", "Vimal", "Ashan"];
const cities = ["Colombo", "Kandy", "Jaffna", "Galle", "Negombo", "Batticaloa", "Kurunegala", "Trincomalee"], rel = ["Hindu", "Buddhist", "Roman Catholic", "Hindu", "Buddhist", "Muslim", "Christian"], edu = ["Bachelor's degree", "Master's degree", "Diploma", "Professional qualification", "Bachelor's degree"], occ = ["Education", "Engineering", "Healthcare", "IT and software", "Accounting and finance", "Business owner", "Law"];
const abouts = ["I teach at a primary school and spend most weekends with my family. I like long train rides, strong tea and people who keep their word.", "I work in software and cook to relax. I would like a partner who enjoys quiet evenings as much as a full house at festival time.", "I moved to the city for work and still go home every month. Looking for someone kind, steady and ready to build a home together."];
const at = <T,>(a: T[], i: number) => a[i % a.length], tones = [["#8a2a48", "#d6b46a"], ["#3f2a4d", "#b76e79"], ["#274a4a", "#e0bd84"], ["#7a4a2a", "#f0d9b0"]];
/** An abstract silhouette, never a photo of a real person. */
async function portrait(key: string, i: number, woman: boolean) {
  const n = Math.floor(i / 2), [a, b] = at(tones, n + (woman ? 0 : 2)), cloth = at(woman ? ["#641c32", "#d6b46a", "#2f5d5a", "#b76e79", "#4a3560"] : ["#282323", "#3c4f63", "#641c32", "#5a5347", "#274a4a"], n), skin = at(["#c98f6b", "#b67a55", "#d6a27f", "#a86c49"], n + 1), hair = woman && n % 3 === 1 ? `<circle cx="300" cy="196" r="46" fill="#1b050c"/><path d="M215 320c-8-84 34-124 85-124s93 40 85 124z" fill="#1b050c"/>` : woman ? `<path d="M190 330c0-90 50-140 110-140s110 50 110 140c0 90 20 150 40 190H150c20-40 40-100 40-190z" fill="#1b050c"/>` : `<path d="M215 300c-5-80 35-118 85-118s90 38 85 118z" fill="#1b050c"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><defs><radialGradient id="g" cx=".65" cy=".25"><stop stop-color="${b}"/><stop offset="1" stop-color="${a}"/></radialGradient></defs><rect width="600" height="750" fill="url(#g)"/>${hair}<ellipse cx="300" cy="320" rx="76" ry="98" fill="${skin}"/><path d="M268 395h64v60h-64z" fill="${skin}" opacity=".88"/><path d="M90 750c10-190 100-290 210-290s200 100 210 290z" fill="${cloth}"/><text x="300" y="725" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#fff9f1">Sample picture</text></svg>`;
  const buf = await sharp(Buffer.from(svg)).webp({ quality: 84 }).toBuffer(); await mkdir(`.data/photos/${key.split("/")[0]}`, { recursive: true }); await writeFile(`.data/photos/${key}`, buf); return buf.length;
}
const hash = await hashPassword("SamplePass123");
for (let i = 0; i < 24; i++) {
  const woman = i % 2 === 0, n = Math.floor(i / 2), first = (woman ? F : M)[n], age = woman ? 24 + ((n * 5) % 10) : 26 + ((n * 7) % 11), pend = i >= 21;
  const [u] = await sql`insert into users (full_name, email, email_verified_at, phone, phone_verified_at, password_hash, is_sample, created_at) values (${`${first} Sample`}, ${`sample${i + 1}@example.com`}, now(), ${`+9470000${String(1000 + i)}`}, now(), ${hash}, true, now() - make_interval(days => ${(i * 5) % 28})) returning id`;
  const [p] = await sql`insert into user_profiles (user_id, gender, date_of_birth, height_cm, marital_status, religion, mother_tongue, nationality, country, city, about, status, name_visibility, photo_privacy, feature_publicly, submitted_at, approved_at, privacy_accepted_at, terms_accepted_at, terms_version)
    values (${u.id}, ${woman ? "female" : "male"}, current_date - make_interval(years => ${age}, days => ${i * 9 + 5}), ${woman ? 152 + ((n * 3) % 18) : 166 + ((n * 4) % 20)}, ${i % 9 === 8 ? "Divorced" : "Never married"}, ${at(rel, n)}, ${n % 2 ? "Sinhala" : "Tamil"}, 'Sri Lankan', ${i % 7 === 6 ? "United Kingdom" : "Sri Lanka"}, ${i % 7 === 6 ? "London" : at(cities, n)}, ${at(abouts, i)}, ${pend ? "pending" : "approved"}, ${i % 3 === 2 ? "id" : "first"}, ${i % 6 === 5 ? "accepted" : "members"}, ${i % 5 === 0}, now() - interval '2 days', ${pend ? null : sql`now() - make_interval(days => ${i})`}, now(), now(), '2027-01') returning *`;
  const e = { profile_id: p.id, qualification: at(edu, n), institution: "University of Colombo" }, c = { profile_id: p.id, occupation: at(occ, n + (woman ? 0 : 2)), employment_country: p.country }, f = { profile_id: p.id, siblings: n % 4, family_type: n % 3 ? "Nuclear family" : "Extended family", father_occupation: "Retired teacher", mother_occupation: "Homemaker" };
  const l = { profile_id: p.id, food: at(["Everything", "Vegetarian", "No beef"], n), smoking: "Never", drinking: n % 3 ? "Never" : "Occasionally", languages: n % 2 ? ["Sinhala", "English"] : ["Tamil", "English"], hobbies: ["Cooking", "Reading"], interests: ["Travel", "Music"].slice(0, 1), outlook: at([["Family comes first", "Traditional"], ["Career focused", "Open to relocating"], ["Easygoing", "Loves to travel", "Family comes first"]], n) };
  const pr = { profile_id: p.id, age_min: woman ? age : Math.max(21, age - 7), age_max: woman ? age + 8 : age + 1, religions: n % 3 ? [at(rel, n)] : [], countries: ["Sri Lanka"], marital_statuses: ["Never married"], outlook: ["Family comes first"] };
  await sql`insert into education_details ${sql(e)}`; await sql`insert into career_details ${sql(c)}`; await sql`insert into family_details ${sql(f)}`; await sql`insert into lifestyle_details ${sql(l)}`; await sql`insert into partner_preferences ${sql(pr)}`;
  const key = `${p.id}/p.webp`, bytes = await portrait(key, i, woman); await portrait(`${p.id}/t.webp`, i, woman);
  await sql`insert into profile_photos (profile_id, storage_key, thumb_key, is_primary, status, width, height, bytes) values (${p.id}, ${key}, ${`${p.id}/t.webp`}, true, ${pend ? "pending" : "approved"}, 600, 750, ${bytes})`;
  await sql`update user_profiles set completion = ${completionOf({ ...p, ...e, ...c, ...f, ...l, pref_age_min: pr.age_min, pref_age_max: pr.age_max }, true)} where id = ${p.id}`;
  await sql`insert into profile_verifications (profile_id, kind, outcome) values (${p.id}, 'profile', 'submitted')`; if (!pend) await sql`insert into profile_verifications (profile_id, kind, outcome) values (${p.id}, 'profile', 'approved')`;
  await sql`insert into social_registrations (user_id, source, campaign, registered_at) select ${u.id}, ${at(["facebook", "whatsapp", "direct", "facebook"], i)}, ${at(["sample-advert", "sample-broadcast", null, "sample-post"], i)}, created_at from users where id = ${u.id}`;
}
console.log("Added 24 sample members. Log in as sample1@example.com to sample21@example.com with password SamplePass123");
await sql.end();
