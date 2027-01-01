import type { Metadata } from "next";
import { AdminNav } from "@/components/admin-nav";
import { sql } from "@/lib/db";
import { can, roleLabels, type Permission } from "@/lib/permissions";
import { requireAdmin } from "@/lib/session";
export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };
const NAV: [string, string, Permission | null, string?][] = [["/admin", "Overview", null], ["/admin/approvals", "Approvals", "profiles.review", "approvals"], ["/admin/users", "Members", "users.view"], ["/admin/reports", "Member reports", "reports.manage", "reports"], ["/admin/campaigns", "Campaigns", "analytics.view"], ["/admin/memberships", "Memberships", "memberships.manage"], ["/admin/payments", "Payments", "payments.view"],
  ["/admin/messages", "WhatsApp and email", "messages.view"], ["/admin/enquiries", "Enquiries", "messages.view", "enquiries"], ["/admin/stories", "Success stories", "content.manage"], ["/admin/content", "Website content", "content.manage"], ["/admin/matching", "Matching weights", "matching.manage"], ["/admin/admins", "Admins and roles", null], ["/admin/audit", "Activity log", "audit.view"]];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const a = await requireAdmin();
  const [c] = await sql`select (select count(*)::int from user_profiles p join users u on u.id = p.user_id where p.status = 'pending' and u.status = 'active') as approvals, (select count(*)::int from reports where status = 'open') as reports, (select count(*)::int from contact_messages where handled_at is null) as enquiries`;
  return <div className="min-h-svh lg:grid lg:grid-cols-[15.5rem_1fr]"><AdminNav name={a.name} role={roleLabels[a.role]} items={NAV.filter(([, , p]) => !p || can(a.role, p)).map(([href, label, , k]) => ({ href, label: href === "/admin/admins" && !can(a.role, "admins.manage") ? "My password" : label, count: k ? c[k] : undefined }))} /><main id="main" className="min-w-0 px-4 py-7 sm:px-8 lg:px-10 lg:py-10"><div className="mx-auto max-w-6xl">{children}</div></main></div>;
}
