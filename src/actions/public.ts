"use server";
import { z } from "zod";
import type { FormState } from "@/components/form";
import { sql } from "@/lib/db";
import { allow, clientIp, TOO_MANY } from "@/lib/rate-limit";

const schema = z.object({ name: z.string().trim().min(2, "Enter your name").max(100), email: z.email("Enter a valid email address").max(200), message: z.string().trim().min(10, "Tell us a little more").max(3000, "Keep this under 3,000 characters") });
export async function sendContact(_: FormState, form: FormData): Promise<FormState> {
  if (form.get("website")) return { ok: true, message: "Message sent." }; // hidden field that only bots fill in
  const values = { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), message: String(form.get("message") ?? "") };
  const r = schema.safeParse(values);
  if (!r.success) return { errors: Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])), values, message: "Check the highlighted fields." };
  if (!(await allow(`contact:${await clientIp()}`, 5, 3600))) return { message: TOO_MANY, values };
  await sql`insert into contact_messages ${sql(r.data)}`;
  return { ok: true, message: "Message sent. We will reply by email." };
}
