import Link from "next/link";
import { resolveReport } from "@/actions/admin";
import { ActionForm, Input, Submit } from "@/components/form";
import { PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
export default async function Page() {
  await requireAdmin("reports.manage");
  const rs = await sql`select r.*, p.display_id, p.user_id, q.display_id as by_id, a.name as closer from reports r join user_profiles p on p.id = r.reported_id left join user_profiles q on q.id = r.reporter_id left join admin_users a on a.id = r.resolved_by order by (r.status = 'open') desc, r.created_at desc limit 200`;
  return <><PageHead title="Member reports" lead="The reported member is never told who reported them." /><ul className="space-y-4">{rs.map((r) => <li key={r.id} className="panel p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-2xl text-burgundy">{r.reason}</h2><span className={`tag ${r.status === "open" ? "tag-warn" : ""}`}>{r.status === "open" ? "Open" : r.status === "actioned" ? "Action taken" : "Dismissed"}</span></div><p>About <Link className="link" href={`/admin/users/${r.user_id}`}>{r.display_id}</Link>, from {r.by_id ?? "a former member"}. {dateTime(r.created_at)}</p>{r.details && <p className="mt-2 whitespace-pre-line">{r.details}</p>}
    {r.status === "open" ? <ActionForm action={resolveReport} className="mt-4"><input type="hidden" name="id" value={r.id} /><Input name="note" label="What did you decide?" maxLength={500} /><div className="mt-3 flex gap-2"><Submit name="to" value="actioned" className="btn btn-primary btn-sm" busy="Saving…">Close, action taken</Submit><Submit name="to" value="dismissed" className="btn btn-line btn-sm" busy="Saving…">Dismiss</Submit></div></ActionForm> : <p className="mt-2 text-muted">{r.resolution} {r.closer && `Closed by ${r.closer}.`}</p>}</li>)}</ul>{!rs.length && <p className="text-muted">No reports.</p>}</>;
}
