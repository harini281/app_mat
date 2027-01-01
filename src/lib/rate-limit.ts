import { headers } from "next/headers";
import { sql } from "./db";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "local").trim().slice(0, 64);
}
/** Fixed window counter in PostgreSQL, so limits hold across every server instance. */
export async function allow(key: string, max: number, seconds: number) {
  const [row] = await sql<{ hits: number }[]>`
    insert into rate_limits (key, hits, reset_at) values (${key}, 1, now() + make_interval(secs => ${seconds}))
    on conflict (key) do update set
      hits = case when rate_limits.reset_at < now() then 1 else rate_limits.hits + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
    returning hits`;
  return row.hits <= max;
}
export const TOO_MANY = "Too many attempts. Wait a few minutes, then try again.";
