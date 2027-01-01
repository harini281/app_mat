import { saveWeights } from "@/actions/admin";
import { ActionForm, Input, Submit } from "@/components/form";
import { PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
export default async function Page() { await requireAdmin("matching.manage"); const ws = await sql`select * from match_weights order by sort`, t = ws.reduce((n, w) => n + w.weight, 0); return <><PageHead title="Matching weights" lead="A bigger number makes that preference count for more. Only the balance between them matters, so they do not need to add up to 100. Zero switches one off." /><ActionForm action={saveWeights} className="panel max-w-3xl p-6"><div className="grid gap-5 sm:grid-cols-3">{ws.map((w) => <Input key={w.criterion} name={w.criterion} label={w.label} inputMode="numeric" defaultValue={String(w.weight)} hint={`${Math.round((w.weight / t) * 100)}% of the total now`} />)}</div><Submit className="btn btn-primary mt-6" busy="Saving…">Save weights</Submit></ActionForm></>; }
