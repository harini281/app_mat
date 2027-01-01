export type Role = "super_admin" | "moderator" | "support" | "finance" | "content";
export type Permission =
  | "users.view" | "users.edit" | "users.suspend" | "users.delete" | "profiles.review" | "reports.manage"
  | "payments.view" | "memberships.manage" | "messages.view" | "content.manage" | "matching.manage" | "admins.manage" | "audit.view" | "analytics.view";

const grants: Record<Exclude<Role, "super_admin">, Permission[]> = {
  moderator: ["analytics.view", "users.view", "users.edit", "users.suspend", "profiles.review", "reports.manage"],
  support: ["analytics.view", "users.view", "users.edit", "messages.view", "reports.manage"],
  finance: ["analytics.view", "payments.view", "memberships.manage"],
  content: ["content.manage"],
};
export const can = (role: Role, p: Permission) => role === "super_admin" || grants[role].includes(p);
export const roleLabels: Record<Role, string> = {
  super_admin: "Super admin", moderator: "Moderator", support: "Support", finance: "Finance", content: "Content editor",
};
export const roleNotes: Record<Role, string> = {
  super_admin: "Everything, including admins, matching weights and deletion",
  moderator: "Reviews profiles and photos, handles reports, suspends accounts",
  support: "Looks up and corrects member details, sees messages and enquiries",
  finance: "Payments, plans and memberships only",
  content: "Website text and success stories only",
};
