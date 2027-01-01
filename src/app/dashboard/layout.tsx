import type { Metadata } from "next";
import { SideNav } from "@/components/side-nav";
import { sql } from "@/lib/db";
import { requireVerified } from "@/lib/session";
export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireVerified();
  const [c] = await sql<{ interests: number; messages: number; notifications: number }[]>`select
    (select count(*)::int from interests i join user_profiles p on p.id = i.from_profile join users s on s.id = p.user_id where i.to_profile = ${u.profile_id} and i.status = 'pending' and p.status = 'approved' and s.status = 'active') as interests,
    (select count(*)::int from messages m join conversations c on c.id = m.conversation_id where ${u.profile_id} in (c.profile_a, c.profile_b) and m.sender_id <> ${u.profile_id} and m.read_at is null) as messages,
    (select count(*)::int from notifications where user_id = ${u.id} and read_at is null) as notifications`;
  return <div className="min-h-svh lg:grid lg:grid-cols-[17.5rem_1fr]"><SideNav counts={{ ...c }} /><main id="main" className="min-w-0 px-4 pb-28 pt-7 sm:px-8 lg:px-12 lg:pb-16 lg:pt-11"><div className="mx-auto max-w-6xl">{children}</div></main></div>;
}
