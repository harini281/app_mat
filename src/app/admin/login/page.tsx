import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminLogin } from "@/actions/admin";
import { ActionForm, Input, Submit } from "@/components/form";
import { Mark } from "@/components/logo";
import { getAdmin } from "@/lib/session";
export const metadata: Metadata = { title: "Administrator login", robots: { index: false } };
export default async function Page() { if (await getAdmin()) redirect("/admin"); return <main id="main" className="grid min-h-svh place-items-center bg-night p-5"><div className="w-full max-w-sm rounded-3xl bg-ivory p-8"><Mark className="h-14 w-auto" /><h1 className="title mb-6 mt-4 text-burgundy">Administrator login</h1><ActionForm action={adminLogin} className="space-y-5"><Input name="email" label="Email" type="email" autoComplete="username" /><Input name="password" label="Password" type="password" autoComplete="current-password" /><Submit className="btn btn-primary w-full" busy="Logging in…">Log in</Submit></ActionForm></div></main>; }
