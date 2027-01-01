import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { sql } from "../src/lib/db";
import { hashPassword } from "../src/lib/security";

// Values can come from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD, or be typed when asked.
const rl = createInterface({ input: process.stdin, output: process.stdout });
const name = process.env.ADMIN_NAME || (await rl.question("Name: ")), email = (process.env.ADMIN_EMAIL || (await rl.question("Email: "))).trim().toLowerCase(), pw = process.env.ADMIN_PASSWORD || (await rl.question("Password (12 characters or more): "));
rl.close();
if (!name || !email.includes("@") || pw.length < 12) { console.error("A name, an email and a password of at least 12 characters are needed."); process.exit(1); }
await sql`insert into admin_users (name, email, role, password_hash) values (${name}, ${email}, 'super_admin', ${await hashPassword(pw)}) on conflict (email) do update set password_hash = excluded.password_hash, active = true`;
console.log(`Super admin ready: ${email}. Log in at /admin/login`);
await sql.end();
