"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { blockMember, expressInterest, reportMember, respondInterest, sendMessage, withdrawInterest } from "@/actions/member";
import { ActionForm, Area, Modal, Submit } from "./form";

export function InterestForm({ id, sent, received, name, small }: { id: string; sent: string | null; received: string | null; name: string; small?: boolean }) {
  const size = small ? "btn-sm" : "";
  if (sent === "accepted" || received === "accepted") return <a href="/dashboard/messages" className={`btn btn-gold ${size}`}>Open chat</a>;
  if (received === "pending") return <AnswerForm id={id} small={small} />;
  if (sent === "pending") return <span className="tag tag-warn self-center">Interest sent</span>;
  if (sent === "declined" || received === "declined") return <span className="tag self-center">Interest closed</span>;
  return <Modal trigger="Express interest" title={`Send an interest to ${name}`} className={`btn btn-gold ${size}`}>
    <ActionForm action={expressInterest}><input type="hidden" name="id" value={id} /><Area name="message" label="Add a short note (optional)" maxLength={300} rows={3} hint="They see your profile and this note. If they accept, a private chat opens." /><Submit className="btn btn-primary mt-4" busy="Sending…">Send interest</Submit></ActionForm></Modal>;
}
export const AnswerForm = ({ id, small }: { id: string; small?: boolean }) => (
  <form action={respondInterest} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={id} /><Submit name="answer" value="accept" className={`btn btn-primary ${small ? "btn-sm" : ""}`} busy="Accepting…">Accept interest</Submit><Submit name="answer" value="decline" className={`btn btn-line ${small ? "btn-sm" : ""}`} busy="Declining…">Decline</Submit></form>
);
export const WithdrawForm = ({ id }: { id: string }) => <form action={withdrawInterest}><input type="hidden" name="id" value={id} /><Submit className="btn btn-line btn-sm" busy="Withdrawing…">Withdraw</Submit></form>;
export function SafetyForms({ id, name }: { id: string; name: string }) {
  return (
    <div className="flex flex-wrap gap-1">
      <Modal trigger="Report" title={`Report ${name}`} className="btn btn-quiet btn-sm"><ActionForm action={reportMember} className="space-y-4"><input type="hidden" name="id" value={id} />
        <div><label htmlFor="rr" className="label">What is wrong?</label><select id="rr" name="reason" className="field" defaultValue=""><option value="">Choose</option>{["Fake profile or photos", "Asked for money", "Harassment or threats", "Already married", "Under 18", "Something else"].map((r) => <option key={r}>{r}</option>)}</select></div>
        <Area name="details" label="Tell us what happened" maxLength={1000} /><Submit busy="Sending…">Send report</Submit></ActionForm></Modal>
      <Modal trigger="Block" title={`Block ${name}?`} className="btn btn-quiet btn-sm"><p>You will not see each other anywhere on the site, and any chat closes. They are not told.</p><form action={blockMember} className="mt-4"><input type="hidden" name="id" value={id} /><Submit className="btn btn-bad" busy="Blocking…">Block member</Submit></form></Modal>
    </div>
  );
}
export function Composer({ id }: { id: string }) {
  return <ActionForm action={sendMessage} resetOnOk className="border-t border-line bg-[#fffdf9] p-3 sm:p-4"><input type="hidden" name="id" value={id} />
    <div className="flex items-end gap-2"><label htmlFor="msg" className="sr-only">Message</label><textarea id="msg" name="body" rows={1} maxLength={2000} placeholder="Write a message" className="field max-h-40 [field-sizing:content]" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer: fine)").matches) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} /><Submit busy="Sending…">Send</Submit></div></ActionForm>;
}
/** Checks for new messages while the page is open and visible, and keeps the latest one in view. */
export function LiveRefresh({ count }: { count: number }) {
  const r = useRouter(), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: "end" }); }, [count]);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) r.refresh(); }, 7000); return () => clearInterval(t); }, [r]);
  return <div ref={ref} />;
}
