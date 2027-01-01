import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { logout } from "@/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { CodeForm, ContactForm } from "@/components/code-forms";
import { Modal } from "@/components/form";
import { maskPhone } from "@/lib/format";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Confirm your details" };
export default async function Page() {
  const u = await requireUser("/verify");
  if (u.phone_verified_at && u.email_verified_at) redirect(u.profile_status === "draft" ? "/onboarding/personal" : "/dashboard");
  const kind = u.phone_verified_at ? "email" : "phone", value = kind === "phone" ? u.phone : u.email;
  const noun = kind === "phone" ? "number" : "email";
  return (
    <AuthShell aside="Two quick checks" title={value ? `Confirm your ${noun}` : `Add your ${kind === "phone" ? "mobile number" : "email"}`}
      lead={value ? <>{kind === "email" && "Number confirmed. "}Enter the code we sent to <strong className="text-charcoal">{kind === "phone" ? maskPhone(value) : value}</strong>.</> : "We use it to protect your account. Other members never see it."}>
      {value ? <><CodeForm kind={kind} /><div className="mt-2"><Modal trigger={`Use a different ${noun}`} title={`Change your ${noun}`} className="btn btn-quiet -ml-3"><ContactForm kind={kind} /></Modal></div></> : <ContactForm kind={kind} consent={kind === "phone"} />}
      <form action={logout} className="mt-6 border-t border-line pt-4"><button className="link">Log out and finish later</button></form>
    </AuthShell>
  );
}
