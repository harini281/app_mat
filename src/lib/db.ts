import postgres from "postgres";
import { sslFor } from "./db-url";
import { env } from "./env";

const g = globalThis as unknown as { __sql?: ReturnType<typeof connect> };
function connect() {
  // prepare:false keeps this compatible with Supabase's transaction pooler.
  return postgres(env.databaseUrl, { ssl: sslFor(env.databaseUrl), max: Number(process.env.DB_POOL || 5), prepare: false, idle_timeout: 20, onnotice: () => {} });
}
/** Tagged template client: every interpolated value becomes a bound parameter, never SQL text. */
export const sql = (g.__sql ??= connect());
export type Tx = postgres.TransactionSql;
