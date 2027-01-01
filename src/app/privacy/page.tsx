import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";
import { site } from "@/lib/site";
export const metadata: Metadata = { title: "Privacy policy", description: `How ${site.name} handles your information.` };
export default function Page() { return <ProsePage title="Privacy" updated="1 January 2027">
  <p>This page explains what {site.name} collects, why, and the choices you have.</p>
  <h2>What we collect</h2><ul><li>Account details: your name, email, mobile number and password. Passwords are stored in a scrambled form that we cannot read.</li><li>Profile details you choose to add, including religion, community, family, income and photos. Some of these are sensitive, so we ask for your agreement before showing them to anyone.</li><li>How you reached us, such as a Facebook or WhatsApp campaign name.</li><li>What you do on the site: interests, messages, profile views and payments. We never receive your full card number.</li></ul>
  <h2>Who can see it</h2><p>Approved members see your profile, following your privacy settings. Your phone number, email and birth date are never shown to members. Our review team can see your profile and photos, and every change they make is logged. Profiles are kept out of search engines.</p>
  <h2>Companies that help us</h2><p>We use providers for hosting, storage, email, text and WhatsApp messages, and PayHere for payments. They may process information outside Sri Lanka, and only to provide their service to us. If you log in with Facebook, we receive your name and email from Meta.</p>
  <h2>Messages from us</h2><p>We send WhatsApp updates only if you agreed. Reply STOP or change it in account settings at any time.</p>
  <h2>How long we keep it</h2><p>If you delete your account, your profile disappears at once. We erase your details, photos and messages after 30 days. Payment records are kept for as long as tax law requires.</p>
  <h2>Your rights</h2><p>You can see and correct your details in your account, withdraw your agreement, or ask us for a copy. Use the contact form on the home page.</p>
  <h2>Cookies</h2><p>We use one cookie to keep you logged in and one to remember which campaign brought you here, for 30 days. We do not use advertising trackers.</p></ProsePage>; }
