import Link from "next/link";
import { readNotifications } from "@/actions/member";
import { Submit } from "@/components/form";
import { Empty, PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { requireVerified } from "@/lib/session";
export default async function Page() {
  const u = await requireVerified(), ns = await sql`select * from notifications where user_id = ${u.id} order by created_at desc limit 100`;
  return <><PageHead title="Notifications">{ns.some((n) => !n.read_at) && <form action={readNotifications}><Submit className="btn btn-line btn-sm" busy="Marking…">Mark all as read</Submit></form>}</PageHead>
    {ns.length ? <ul className="panel divide-y divide-line">{ns.map((n) => <li key={n.id} className={`flex flex-wrap items-center justify-between gap-3 p-5 ${n.read_at ? "" : "bg-[#fdf5df]/60"}`}><div><p className="font-semibold">{!n.read_at && <span className="sr-only">New: </span>}{n.title}</p><p>{n.body}</p><p className="text-sm text-muted">{dateTime(n.created_at)}</p></div>{n.href && <Link href={n.href} className="btn btn-line btn-sm">Open</Link>}</li>)}</ul> : <Empty title="You are up to date">We will tell you here about interests, messages and your profile review.</Empty>}</>;
}
