import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";
import { site } from "@/lib/site";
export const metadata: Metadata = { title: "Terms", description: `The rules for using ${site.name}.` };
export default function Page() { return <ProsePage title="Terms" updated="1 January 2027">
  <h2>Who can join</h2><p>You must be 18 or older, legally free to marry, and looking for a marriage partner. One person, one account, one profile.</p>
  <h2>Your profile</h2><p>Everything you write must be true and about you. If a relative helps, you must agree to the profile yourself. We review profiles and photos, and may refuse or remove any that break these rules.</p>
  <h2>How to treat others</h2><p>Do not harass anyone, ask for money, advertise, or copy or share another member’s photos or details. We may suspend accounts that do.</p>
  <h2>What we do not promise</h2><p>Match percentages compare stated preferences. They do not predict a happy marriage. We review profiles, but we do not carry out background checks unless a profile shows the ID verified badge, which only covers identity. Make your own enquiries before you decide.</p>
  <h2>Membership and payments</h2><p>Paid memberships last for the time shown and do not renew on their own. Your plan starts once the payment gateway confirms your payment. Contact us within 7 days if something went wrong with a payment.</p>
  <h2>Leaving</h2><p>You can delete your account at any time in account settings.</p>
  <h2>The law</h2><p>These terms follow the laws of Sri Lanka.</p></ProsePage>; }
