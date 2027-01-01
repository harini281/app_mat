import { handleEnquiry } from "@/actions/admin";
import { Submit } from "@/components/form";
import { PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
export default async function Page() { await requireAdmin("messages.view"); const ms = await sql`select * from contact_messages order by (handled_at is null) desc, created_at desc limit 200`; return <><PageHead title="Enquiries" lead="Sent from the contact form on the home page." /><ul className="space-y-4">{ms.map((m) => <li key={m.id} className="panel p-5"><p className="font-semibold">{m.name}, <a className="link" href={`mailto:${m.email}`}>{m.email}</a></p><p className="text-sm text-muted">{dateTime(m.created_at)}{m.handled_at ? ". Answered" : ""}</p><p className="mt-2 whitespace-pre-line">{m.message}</p><form action={handleEnquiry} className="mt-3"><input type="hidden" name="id" value={m.id} /><Submit className="btn btn-line btn-sm" busy="Saving…">{m.handled_at ? "Reopen" : "Mark as answered"}</Submit></form></li>)}</ul>{!ms.length && <p className="text-muted">No enquiries.</p>}</>; }
