import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { login } from "@/actions/auth";
import { AuthShell, FacebookButton } from "@/components/auth-shell";
import { ActionForm, Input, Submit } from "@/components/form";
import { Notice } from "@/components/ui";
import { facebookEnabled } from "@/lib/env";
import { safeNext } from "@/lib/format";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Log in" };
const notices: Record<string, string> = {
  facebook_failed: "Facebook login did not finish. Try again, or use your email and password.", facebook_off: "Facebook login is not available right now.",
  facebook_email: "You already have an account with this email. Log in with your password, then connect Facebook in account settings.", inactive: "This account is not active. Contact us for help.",
};
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams, next = safeNext(q.next);
  if (await getUser()) redirect(next);
  return (
    <AuthShell title="Welcome back" lead={<>New here? <Link href="/register" className="link">Create your profile</Link></>}>
      {notices[q.notice] && <div className="mb-6"><Notice>{notices[q.notice]}</Notice></div>}
      {facebookEnabled() && <FacebookButton label="Log in with Facebook" />}
      <ActionForm action={login} className="space-y-5">
        <input type="hidden" name="next" value={next} />
        <Input name="identifier" label="Email or mobile number" autoComplete="username" /><Input name="password" label="Password" type="password" autoComplete="current-password" />
        <Submit className="btn btn-primary w-full text-base" busy="Logging in…">Log in</Submit>
      </ActionForm>
      <p className="mt-5"><Link href="/forgot-password" className="link">Forgot your password?</Link></p>
    </AuthShell>
  );
}
