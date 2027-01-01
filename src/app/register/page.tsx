import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { register } from "@/actions/auth";
import { AuthShell, FacebookButton } from "@/components/auth-shell";
import { RegisterFields } from "@/components/register-fields";
import { ActionForm, Submit } from "@/components/form";
import { joinText, whatsappLink } from "@/lib/content";
import { facebookEnabled } from "@/lib/env";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Create your profile", description: "Create a private matrimonial profile in about ten minutes." };
export default async function Page() {
  if (await getUser()) redirect("/dashboard");
  const wa = whatsappLink(joinText);
  return (
    <AuthShell title="Create your profile" lead={<>Step 1 of 8. Already a member? <Link href="/login" className="link">Log in</Link></>} aside="Ten minutes to begin">
      {facebookEnabled() && <FacebookButton label="Continue with Facebook" />}
      <ActionForm action={register} className="space-y-5"><RegisterFields /><Submit className="btn btn-primary w-full text-base" busy="Creating your account…">Continue</Submit></ActionForm>
      {wa && <p className="mt-6 text-center text-muted">Need help? <a className="link" href={wa} target="_blank" rel="noopener">Ask us on WhatsApp</a></p>}
    </AuthShell>
  );
}
