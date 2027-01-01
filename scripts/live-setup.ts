import { randomBytes } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import postgres from "postgres";
import { sslFor } from "../src/lib/db-url";
import { getEnv, setEnv } from "../src/lib/env-file";
import { hashPassword } from "../src/lib/security";
import { storageHeaders } from "../src/lib/supabase-key";
import { ask, finish, stop } from "./prompt";

// Everything typed here stays on this computer. Secrets are hidden as you type and saved only in .env.live.

const url = process.env.LIVE_SUPABASE_URL || "https://tfbevrgldivnlsnqhlvi.supabase.co";
console.log(`Setting up ${url}\nIn the Supabase dashboard press Connect and copy the Transaction pooler address.\n`);
const raw = await ask("Transaction pooler address: "), pw = await ask("Database password (hidden): ", true), key = await ask("Secret key, starts with sb_secret_ (hidden): ", true);
if (!/^postgres(ql)?:\/\//.test(raw)) stop("that does not look like a database address.");
if (!key.startsWith("sb_secret_")) stop("use the key that starts with sb_secret_, not the publishable one.");
const db = raw.replace(/\[YOUR-PASSWORD\]/i, encodeURIComponent(pw));
if (!raw.includes("supabase") && !process.env.LIVE_SUPABASE_URL) stop("that address is not a Supabase address.");

const sql = postgres(db, { ssl: sslFor(db), max: 1, prepare: false, connect_timeout: 15, onnotice: () => {} });
const have = new Set((await sql`select name from schema_migrations`.catch((e) => stop(`could not open the database. Check the address and password. (${e.message})`))).map((r) => r.name));
const missing = (await readdir("db/migrations")).filter((f) => f.endsWith(".sql") && !have.has(f));
if (missing.length) stop(`these updates are not in the database yet: ${missing.join(", ")}. Run npm run db:migrate with this address first.`);
console.log("Database: connected and up to date");

const test = `${url}/storage/v1/object/member-photos/setup/check.webp`, headers = storageHeaders(key), tiny = Buffer.from("UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==", "base64");
const up = await fetch(test, { method: "POST", headers: { ...headers, "content-type": "image/webp", "x-upsert": "true" }, body: new Uint8Array(tiny) });
if (!up.ok) stop(`photo storage refused the upload (${up.status}). Check the secret key.`);
const open = await fetch(`${url}/storage/v1/object/public/member-photos/setup/check.webp`);
if (open.ok) stop("the photo bucket is public. Make member-photos private in Supabase before you continue.");
const back = await fetch(test, { headers }); await fetch(test, { method: "DELETE", headers });
if (!back.ok) stop("the test photo could not be read back.");
console.log("Photos: upload, private read and delete all work");

const name = await ask("\nYour name, for the administrator login: "), email = (await ask("Administrator email: ")).toLowerCase(), adminPw = await ask("Administrator password, 12 characters or more (hidden): ", true);
if (name.length < 2 || !email.includes("@") || adminPw.length < 12) stop("enter a name, an email and a password of at least 12 characters, then run this again.");
await sql`insert into admin_users (name, email, role, password_hash) values (${name}, ${email}, 'super_admin', ${await hashPassword(adminPw)}) on conflict (email) do update set password_hash = excluded.password_hash, active = true`;
console.log(`Administrator: ${email} is ready`);

const site = (await ask("\nWebsite address, or press Enter to add it later: ")) || "https://example.vercel.app", random = () => randomBytes(32).toString("hex");
// Running this again keeps services that were already connected, and the same secrets, so nobody is logged out.
const old = await readFile(".env.live", "utf8").catch(() => "");
await writeFile(".env.live", setEnv(old, { APP_ENV: "production", SITE_URL: site.includes("example") ? getEnv(old, "SITE_URL") || site : site, DATABASE_URL: db, AUTH_SECRET: getEnv(old, "AUTH_SECRET") || random(), CRON_SECRET: getEnv(old, "CRON_SECRET") || random(), SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, SUPABASE_BUCKET: "member-photos" }), { mode: 0o600 });
console.log("\nSaved .env.live. Import it into Vercel under Environment Variables. Keep it private.");
finish(); await sql.end();
