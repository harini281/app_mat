import { retryMessage } from "@/actions/admin";
import { Submit } from "@/components/form";
import { Notice, PageHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { env, whatsappEnabled } from "@/lib/env";
import { dateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { TEMPLATES } from "@/lib/templates";
const S: Record<string, [string, string]> = { queued: ["tag-warn", "Queued"], sent: ["tag-good", "Sent"], delivered: ["tag-good", "Delivered"], read: ["tag-good", "Read"], failed: ["tag-bad", "Failed"], not_configured: ["", "Channel not set up"] };
export default async function Page() {
  await requireAdmin("messages.view"); const ms = await sql`select m.*, p.display_id from outbound_messages m left join user_profiles p on p.user_id = m.user_id order by m.created_at desc limit 150`;
  return <><PageHead title="WhatsApp and email" lead="Messages go out automatically. WhatsApp is only used for members who agreed to it." />{!whatsappEnabled() && <div className="mb-4"><Notice>WhatsApp is not connected yet, so WhatsApp messages are saved here but not sent.</Notice></div>}{!env.email.key && <div className="mb-4"><Notice>Email is not connected yet.</Notice></div>}
    <div className="panel overflow-x-auto"><table className="table"><thead><tr><th>Time</th><th>Member</th><th>Channel</th><th>Message</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead><tbody>{ms.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{dateTime(m.created_at)}</td><td>{m.display_id}</td><td>{m.channel === "whatsapp" ? "WhatsApp" : "Email"}</td><td>{TEMPLATES[m.template as keyof typeof TEMPLATES]?.subject ?? m.template}{m.error && <p className="text-sm text-bad">{m.error}</p>}</td><td><span className={`tag ${S[m.status][0]}`}>{S[m.status][1]}</span></td><td>{["failed", "not_configured", "queued"].includes(m.status) && <form action={retryMessage}><input type="hidden" name="id" value={m.id} /><Submit className="btn btn-line btn-sm" busy="Sending…">Send again</Submit></form>}</td></tr>)}</tbody></table>{!ms.length && <p className="p-5 text-muted">No messages yet.</p>}</div>
    <section className="panel mt-6 p-5"><h2 className="text-2xl text-burgundy">Templates to register with WhatsApp</h2><p className="mb-4 mt-1 text-muted">Create each one in WhatsApp Manager with this exact name and text, as a Utility template. Also create verification_code as an Authentication template with a copy code button.</p><dl className="divide-y divide-line">{Object.entries(TEMPLATES).map(([k, t]) => <div key={k} className="py-3"><dt className="font-semibold">{k}</dt><dd>{t.body}</dd></div>)}</dl></section></>;
}
