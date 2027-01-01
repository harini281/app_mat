import { site } from "./site";
type T = { subject: string; essential: boolean; /** Exact body to register in WhatsApp Manager. */ body: string; text: (p: string[]) => string };
const make = (subject: string, essential: boolean, body: string): T => ({
  subject, essential, body, text: (p) => body.replace(/\{\{(\d)\}\}/g, (_, n) => p[Number(n) - 1] ?? ""),
});
/** Each key is the template name to register with Meta (category: utility). */
export const TEMPLATES = {
  registration_confirmation: make(`Welcome to ${site.name}`, true, `Hello {{1}}, your ${site.name} account is ready. Finish your profile whenever you like and we will review it before anyone sees it.`),
  profile_received: make("We have your profile", true, `Hello {{1}}, we have received your profile. Our team will review it and let you know the result.`),
  profile_approved: make("Your profile is approved", true, `Good news {{1}}, your ${site.name} profile is approved. Members can now find you, and you can start looking for your match.`),
  profile_rejected: make("About your profile", true, `Hello {{1}}, we could not approve your profile. Reason: {{2}}. You can correct it and submit again from your account.`),
  profile_changes: make("Your profile needs a small change", true, `Hello {{1}}, we need one more thing before approving your profile: {{2}}. Open your account to update it.`),
  interest_received: make("Someone is interested in you", false, `Hello {{1}}, a member has sent you an interest on ${site.name}. Open your account to see their profile and reply.`),
  interest_accepted: make("Your interest was accepted", false, `Hello {{1}}, your interest was accepted. You can now chat on ${site.name}.`),
  membership_active: make("Your membership is active", true, `Thank you {{1}}. Your {{2}} membership is active until {{3}}. Your invoice is in your account.`),
  membership_expiring: make("Your membership ends soon", true, `Hello {{1}}, your {{2}} membership ends on {{3}}. Renew from your account if you would like to continue. Nothing is charged automatically.`),
  membership_expired: make("Your membership has ended", true, `Hello {{1}}, your {{2}} membership has ended. Your profile stays live on the Free plan.`),
  account_notice: make(`About your ${site.name} account`, true, `Hello {{1}}, there is an update on your account: {{2}}. Contact us if you have questions.`),
} satisfies Record<string, T>;
export type TemplateName = keyof typeof TEMPLATES;
