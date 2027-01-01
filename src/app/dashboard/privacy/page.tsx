import { unblockMember } from "@/actions/member";
import { savePrivacy } from "@/actions/profile";
import { ActionForm, Submit } from "@/components/form";
import { Notice, PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { ownRecord } from "@/lib/members";
import { requireVerified } from "@/lib/session";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams, u = await requireVerified(), r = await ownRecord(u.profile_id);
  const blocked = await sql`select p.id, p.display_id from blocked_users b join user_profiles p on p.id = b.blocked_id where b.blocker_id = ${u.profile_id} order by b.created_at desc`;
  const Radio = ({ name, title, opts }: { name: string; title: string; opts: [string, string][] }) => <fieldset className="border-t border-line pt-6"><legend className="float-left mb-3 w-full text-xl font-semibold">{title}</legend><div className="clear-both space-y-3">{opts.map(([v, l]) => <label key={v} className="flex gap-3"><input type="radio" name={name} value={v} defaultChecked={r[name] === v} className="check" />{l}</label>)}</div></fieldset>;
  const Tick = ({ name, title, text }: { name: string; title: string; text: string }) => <label className="flex gap-3"><input type="checkbox" name={name} defaultChecked={r[name]} className="check" /><span><span className="font-semibold">{title}</span><br /><span className="text-muted">{text}</span></span></label>;
  return <><PageHead title="Privacy settings" lead="Your phone number, email and birth date are never shown to members." />{q.blocked && <div className="mb-6"><Notice tone="good">Member blocked. You will no longer see each other.</Notice></div>}
    <ActionForm action={savePrivacy} className="panel space-y-7 p-6 sm:p-8">
      <div className="space-y-5"><Tick name="searchable" title="Show my profile in search and recommendations" text="Turn this off to take a break. People you are already connected with can still see you." /><Tick name="record_views" title="Let members know when I view them" text="When this is off, you leave no trace on profiles you open." /><Tick name="show_income" title="Show my income" text="Only if you filled it in." /><Tick name="feature_publicly" title="Feature me on the public home page" text="Shows your member ID, age, city, work and education to anyone. Never your name or photo." /></div>
      <Radio name="photo_privacy" title="Who can see your photos" opts={[["members", "All approved members"], ["accepted", "Only people I am connected with"], ["hidden", "No one for now"]]} />
      <Radio name="name_visibility" title="How your name appears" opts={[["id", `Member ID only (${u.display_id})`], ["first", `First name (${u.full_name.split(" ")[0]})`], ["full", `Full name (${u.full_name})`]]} /><Submit busy="Saving…">Save privacy settings</Submit></ActionForm>
    <section className="panel mt-6 p-6 sm:p-8"><h2 className="text-2xl text-burgundy">Blocked members</h2>{blocked.length ? <ul className="mt-3 divide-y divide-line">{blocked.map((b) => <li key={b.id} className="flex items-center justify-between py-3">{b.display_id}<form action={unblockMember}><input type="hidden" name="id" value={b.id} /><Submit className="btn btn-line btn-sm" busy="Unblocking…">Unblock</Submit></form></li>)}</ul> : <p className="mt-2 text-muted">You have not blocked anyone.</p>}</section></>;
}
