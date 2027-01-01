"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form";
import { sql } from "@/lib/db";
import { ownRecord, refreshCompletion } from "@/lib/members";
import { notify } from "@/lib/notify";
import { IDENTITY_FIELDS, isSection, missingIn, parseSection, SECTION_KEYS, SECTIONS, type Field, type Table } from "@/lib/sections";
import { requireVerified } from "@/lib/session";
import { site } from "@/lib/site";
import { remove } from "@/lib/storage";

const NEXT: Record<string, string> = { personal: "career", career: "family", family: "lifestyle", lifestyle: "preferences", preferences: "photos" };

export async function saveSection(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireVerified(), k = String(f.get("section")), intent = String(f.get("intent"));
  if (!isSection(k)) return { message: "Unknown section" };
  const { data, errors, ok } = parseSection(k, f, intent !== "draft");
  if (!ok) return { errors, message: "Check the highlighted answers." };
  const before = await ownRecord(u.profile_id), fields = SECTIONS[k].fields as Field[];
  const byTable = new Map<Table, Record<string, unknown>>();
  for (const x of fields) byTable.set(x.table, { ...byTable.get(x.table), [x.name]: data[x.name] });
  const live = u.profile_status === "approved";
  const identity = live && k === "personal" && IDENTITY_FIELDS.some((n) => String(before[n] ?? "") !== String(data[n] ?? ""));
  await sql.begin(async (tx) => {
    for (const [t, values] of byTable) {
      // Table and column names come from the section definitions in code, never from the request.
      if (t === "user_profiles") await tx`update user_profiles set ${sql(values as never)} where id = ${u.profile_id}`;
      else await tx`insert into ${sql(t)} ${sql({ profile_id: u.profile_id, ...values } as never)} on conflict (profile_id) do update set ${sql(values as never)}`;
    }
    if (identity) {
      await tx`update user_profiles set status = 'pending', submitted_at = now() where id = ${u.profile_id}`;
      await tx`insert into profile_verifications (profile_id, kind, outcome, note) values (${u.profile_id}, 'profile', 'submitted', 'Changed gender, birth date or marital status')`;
    } else if (live && k !== "preferences") await tx`update user_profiles set edited_since_review = true where id = ${u.profile_id}`;
  });
  await refreshCompletion(u.profile_id);
  revalidatePath("/dashboard", "layout");
  if (intent === "draft") redirect("/dashboard?saved=1");
  if (intent === "continue") redirect(f.get("back") === "review" ? "/onboarding/review" : `/onboarding/${NEXT[k]}`);
  return { ok: true, message: identity ? "Saved. Because this is a key detail, we will review your profile again before it goes back live." : "Saved." };
}

export async function photoAction(f: FormData) {
  const u = await requireVerified(), id = String(f.get("id")), op = f.get("op");
  const [ph] = await sql`select * from profile_photos where id = ${id} and profile_id = ${u.profile_id}`;
  if (!ph) return;
  if (op === "primary") await sql.begin(async (tx) => {
    await tx`update profile_photos set is_primary = false where profile_id = ${u.profile_id} and is_primary`;
    await tx`update profile_photos set is_primary = true where id = ${id}`;
  });
  if (op === "remove") {
    await sql.begin(async (tx) => {
      await tx`delete from profile_photos where id = ${id}`;
      if (ph.is_primary) await tx`update profile_photos set is_primary = true where id = (select id from profile_photos where profile_id = ${u.profile_id} order by (status = 'approved') desc, created_at limit 1)`;
    });
    await remove([ph.storage_key, ph.thumb_key]);
    await refreshCompletion(u.profile_id);
  }
  revalidatePath("/onboarding/photos"); revalidatePath("/dashboard", "layout");
}
export async function savePrivacy(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireVerified(), pick = (k: string, ok: string[]) => { const v = String(f.get(k)); return ok.includes(v) ? v : null; };
  const photo = pick("photo_privacy", ["members", "accepted", "hidden"]);
  if (f.get("only") === "photo") { if (photo) await sql`update user_profiles set photo_privacy = ${photo} where id = ${u.profile_id}`; return { ok: true, message: "Saved." }; }
  const name = pick("name_visibility", ["id", "first", "full"]);
  if (!photo || !name) return { message: "Choose an option for each setting." };
  const on = (k: string) => f.get(k) === "on";
  await sql`update user_profiles set photo_privacy = ${photo}, name_visibility = ${name}, show_income = ${on("show_income")}, searchable = ${on("searchable")}, record_views = ${on("record_views")}, feature_publicly = ${on("feature_publicly")} where id = ${u.profile_id}`;
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Privacy settings saved." };
}
export async function submitProfile(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireVerified();
  if (u.profile_status === "pending" || u.profile_status === "approved") return { message: "Your profile has already been sent." };
  const errors: Record<string, string> = {};
  if (f.get("privacy") !== "on") errors.privacy = "We need your agreement before we can show your profile to members";
  if (f.get("terms") !== "on") errors.terms = "Accept the terms to continue";
  const row = await ownRecord(u.profile_id), gaps = SECTION_KEYS.filter((k) => missingIn(k, row).length);
  if (gaps.length) return { errors, message: `Finish these first: ${gaps.map((k) => SECTIONS[k].title.toLowerCase()).join(", ")}.` };
  const [ph] = await sql`select count(*)::int as n from profile_photos where profile_id = ${u.profile_id} and is_primary and status <> 'rejected'`;
  if (!ph.n) return { errors, message: "Add a profile photo first. You can keep it private." };
  if (Object.keys(errors).length) return { errors, message: "Check the boxes above." };
  await sql.begin(async (tx) => {
    await tx`update user_profiles set status = 'pending', submitted_at = now(), privacy_accepted_at = now(), terms_accepted_at = now(), terms_version = ${site.termsVersion}, review_note = null where id = ${u.profile_id}`;
    await tx`insert into profile_verifications (profile_id, kind, outcome) values (${u.profile_id}, 'profile', 'submitted')`;
  });
  await notify(u.id, { type: "profile", title: "We have your profile", body: "Our team will review it and let you know.", href: "/dashboard", template: "profile_received" });
  redirect("/dashboard?submitted=1");
}
