import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";
import { sslFor } from "../src/lib/db-url";

const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!url) { console.error("Set DATABASE_URL in .env first."); process.exit(1); }
const sql = postgres(url, { ssl: sslFor(url), max: 1, prepare: false, onnotice: () => {} });
await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
await sql`alter table schema_migrations enable row level security`;
const done = new Set((await sql`select name from schema_migrations`).map((r) => r.name));
for (const file of (await readdir("db/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(file)) continue;
  const body = await readFile(`db/migrations/${file}`, "utf8");
  await sql.begin(async (tx) => { await tx.unsafe(body); await tx`insert into schema_migrations (name) values (${file})`; });
  console.log("applied", file);
}
console.log("Database is up to date.");
await sql.end();
