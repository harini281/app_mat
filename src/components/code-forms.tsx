"use client";
import { useActionState } from "react";
import { requestReset, resetPassword, sendVerification, setContact, verifyContact } from "@/actions/auth";
import { ActionForm, Input, Submit, type FormState } from "./form";

const DevCode = ({ s }: { s: FormState }) => s?.devCode ? <p className="mt-3 rounded-lg bg-[#fdf5df] px-3 py-2">Development only: your code is <strong className="num">{s.devCode}</strong></p> : null;
export function CodeForm({ kind }: { kind: "phone" | "email" }) {
  const [sent, resend] = useActionState(sendVerification, null);
  return (
    <>
      <ActionForm action={verifyContact} className="space-y-5"><input type="hidden" name="kind" value={kind} />
        <Input key={kind} name="code" label="6 digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} />
        <Submit className="btn btn-primary w-full text-base" busy="Checking…">Confirm {kind === "phone" ? "number" : "email"}</Submit></ActionForm>
      <form action={resend} className="mt-4"><input type="hidden" name="kind" value={kind} /><Submit className="btn btn-quiet -ml-3" busy="Sending…">Send a new code</Submit>
        <p role="status" className={sent?.ok ? "text-good" : "error"}>{sent?.message}</p><DevCode s={sent} /></form>
    </>
  );
}
export function ContactForm({ kind, consent, password, label }: { kind: "phone" | "email"; consent?: boolean; password?: boolean; label?: string }) {
  return (
    <ActionForm action={setContact} className="space-y-5"><input type="hidden" name="kind" value={kind} />
      {kind === "phone" ? <Input name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="077 123 4567" /> : <Input name="email" label="Email" type="email" autoComplete="email" />}
      {password && <Input name="current_password" label="Your password" type="password" autoComplete="current-password" />}
      {consent && <label className="flex gap-3"><input type="checkbox" name="whatsapp_consent" className="check" /><span>Send me account updates on WhatsApp at this number. I can turn this off at any time.</span></label>}
      <Submit busy="Sending code…">{label ?? "Send code"}</Submit></ActionForm>
  );
}
export function ResetForms() {
  const [s, ask] = useActionState(requestReset, null);
  if (!s?.ok) return <form action={ask} className="space-y-5" noValidate><label htmlFor="re" className="label">Email</label><input id="re" name="email" type="email" autoComplete="email" className="field !mt-0" defaultValue={s?.values?.email} aria-invalid={Boolean(s?.errors?.email)} />
    {(s?.errors?.email || s?.message) && <p role="alert" className="error">{s.errors?.email ?? s.message}</p>}<Submit className="btn btn-primary w-full" busy="Sending…">Send me a code</Submit></form>;
  return (
    <><p role="status" className="mb-5">{s.message}</p><DevCode s={s} />
      <ActionForm action={resetPassword} className="mt-5 space-y-5"><input type="hidden" name="email" value={s.values?.email} />
        <Input name="code" label="6 digit code" inputMode="numeric" autoComplete="one-time-code" /><Input name="password" label="New password" type="password" autoComplete="new-password" hint="At least 10 characters" />
        <Submit className="btn btn-primary w-full" busy="Saving…">Save new password</Submit></ActionForm></>
  );
}
