import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ResetForms } from "@/components/code-forms";
export const metadata: Metadata = { title: "Reset your password" };
export default function Page() { return <AuthShell title="Reset your password" lead={<Link href="/login" className="link">Back to log in</Link>}><ResetForms /></AuthShell>; }
