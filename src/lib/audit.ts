import "server-only";
import { sql, type Tx } from "./db";
import { clientIp } from "./rate-limit";

export async function audit(
  who: { adminId?: string; userId?: string }, action: string, entity: string, entityId?: string | null,
  details: Record<string, unknown> = {}, tx: Tx | typeof sql = sql,
) {
  const ip = await clientIp().catch(() => null);
  await tx`insert into audit_logs (admin_id, user_id, action, entity, entity_id, details, ip)
    values (${who.adminId ?? null}, ${who.userId ?? null}, ${action}, ${entity}, ${entityId ?? null}, ${sql.json(details as never)}, ${ip})`;
}
