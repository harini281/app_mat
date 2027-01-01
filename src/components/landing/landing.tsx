import { ArrowUpRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { sendContact } from "@/actions/public";
import { ActionForm, Area, Input, Submit } from "@/components/form";
import { Mark } from "@/components/logo";
import { Brand } from "@/components/ui";
import { plans } from "@/lib/billing";
import { content, joinText, whatsappLink } from "@/lib/content";
import { sql } from "@/lib/db";
import { fitLines } from "@/lib/fit";
import { ageFrom, money } from "@/lib/format";
import { weights } from "@/lib/members";
import { site } from "@/lib/site";
import { PreferenceDemo } from "./preference-demo";
import { RingStory } from "./ring-story";
import { Tilt } from "./tilt";

const nav = [["#profile", "Your profile"], ["#matches", "Matching"], ["#checks", "Our checks"], ["#plans", "Membership"], ["#questions", "Questions"]];
const wrap = "mx-auto w-full max-w-[86rem] px-5 sm:px-8 lg:px-12";

function Bleed({ text, lines, mobile, className = "", svh = 90 }: { text: string; lines: number; mobile: number; className?: string; svh?: number }) {
  return (
    <span className={className} role="presentation">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="hidden md:block">{fitLines(text, lines, 97, svh).map((l) => <span key={l.line} className="bleed-line" style={{ fontSize: l.size }}>{l.line}</span>)}</span>
      <span aria-hidden="true" className="block md:hidden">{fitLines(text, mobile, 94, svh).map((l) => <span key={l.line} className="bleed-line" style={{ fontSize: l.size }}>{l.line}</span>)}</span>
    </span>
  );
}

const STEPS = [
  { title: "The stone is you", text: "Tell your story across eight short steps: your work, your family, how you live. It takes about ten minutes and saves as you go." },
  { title: "Four claws hold it", text: "Your phone, your email, your photos and your profile. We check all four before any other member can see you." },
  { title: "The halo is your hopes", text: "Say what matters in a partner. Every match shows a percentage, what fits, and what differs, so you decide with open eyes." },
  { title: "Two bands, one yes", text: "Send an interest. If they accept, a private chat opens for the two of you. Until then, no one can message you." },
  { title: "Begin yours", text: "Free to create, private until we have checked it, and yours to change at any time.", cta: true },
];

export async function Landing({ title, text, source }: { title?: string; text?: string; source?: "facebook" | "whatsapp" }) {
  const [c, pl, w, stories, featured] = await Promise.all([content(), plans(), weights(),
    sql`select id, kind, names, place, body from success_stories where published order by created_at desc limit 8`,
    sql`select p.display_id, p.date_of_birth, p.city, p.country, c.occupation, e.qualification from user_profiles p join users u on u.id = p.user_id left join career_details c on c.profile_id = p.id left join education_details e on e.profile_id = p.id
        where p.status = 'approved' and p.searchable and p.feature_publicly and u.status = 'active' order by p.approved_at desc limit 6`]);
  const wa = whatsappLink(joinText), h = title ?? c.hero_title;
  const told = stories.filter((s) => s.kind === "story"), quotes = stories.filter((s) => s.kind === "testimonial");
  const social = [["Facebook", c.facebook_url], ["Instagram", c.instagram_url], ["YouTube", c.youtube_url]].filter(([, u]) => /^https:\/\//.test(u));

  return (
    <>
      <header className="dark-stage fixed inset-x-0 top-3 z-40 px-3 sm:top-5 sm:px-6">
        <div className="mx-auto flex max-w-[86rem] items-center justify-between gap-3 rounded-full bg-night/55 py-2 pl-4 pr-2 text-ivory shadow-[inset_0_0_0_1px_rgb(255_249_241/0.14)] backdrop-blur-xl sm:pl-6">
          <Brand tone="gold" />
          <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">{nav.map(([h2, l]) => <a key={h2} href={h2} className="py-2 text-[0.95rem] hover:text-gold">{l}</a>)}</nav>
          <div className="flex items-center gap-1">
            <Link href="/login" className="btn btn-sm whitespace-nowrap !px-3 hover:bg-ivory/10">Log in</Link>
            <Link href="/register" className="btn btn-gold btn-sm hidden sm:inline-flex">Create your profile</Link>
            <details className="relative lg:hidden"><summary className="btn btn-sm list-none hover:bg-ivory/10" aria-label="Menu">Menu</summary>
              <nav aria-label="Sections" className="absolute right-0 top-14 grid w-60 rounded-2xl bg-burgundy-deep p-2 shadow-2xl">{[...nav, ["#contact", "Contact"]].map(([h2, l]) => <a key={h2} href={h2} className="rounded-xl px-4 py-3 hover:bg-ivory/10">{l}</a>)}<Link href="/register" className="btn btn-gold mt-1">Create your profile</Link></nav></details>
          </div>
        </div>
      </header>

      <main id="main">
        <RingStory
          hero={
            <div className="flex h-full min-h-[34rem] flex-col justify-between pb-6 pt-[5.5rem] sm:pb-8 sm:pt-24">
              <h1 className="hero-type"><Bleed text={h} lines={3} mobile={5} svh={67} /></h1>
              <div className="relative z-10 flex flex-col gap-5 px-5 sm:px-8 md:flex-row md:items-end md:justify-between">
                <p className="max-w-sm text-lg leading-snug sm:text-xl">{text ?? c.hero_text}</p>
                <div className="flex flex-wrap gap-2.5 pr-14 md:pr-20">
                  <Link href="/register" className="btn btn-gold px-6">Create your profile</Link>
                  <Link href="/dashboard/matches" className="btn glass text-ivory">Explore matches</Link>
                  {wa && <a href={wa} className="btn glass text-ivory" target="_blank" rel="noopener"><MessageCircle size={18} aria-hidden="true" />Join on WhatsApp</a>}
                </div>
              </div>
            </div>}
          steps={STEPS.map((s, i) => (
            <div key={s.title}>
              {/* Shown only when the 3D scene is not, for example with reduced motion. eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/story/${Math.min(i + 1, 4)}.webp`} alt="" loading="lazy" className="still" />
            <div className="relative flex flex-col gap-4 bg-gradient-to-t from-night via-night/70 to-transparent px-5 pb-10 pt-28 sm:px-8 md:bg-none md:pb-12">
              <h2 className="display max-w-[9ch] text-[clamp(3.4rem,10vw,10rem)] text-ivory">{s.title}</h2>
              <p className="max-w-md pr-16 text-lg leading-snug text-ivory/90 sm:pr-0">{s.text}</p>
              {"cta" in s && <div><Link href="/register" className="btn btn-gold px-7">Create your profile</Link></div>}
            </div></div>))} />

        {c.hero_image && <div className="relative h-[90svh] overflow-hidden bg-night">{/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/site-image?v=${encodeURIComponent(c.hero_image)}`} alt="" loading="lazy" className="h-full w-full object-cover" /></div>}

        <section id="profile" className="overflow-hidden pb-24 pt-24 sm:pt-32">
          <h2 className="text-burgundy"><Bleed text="Ten minutes to tell your story" lines={2} mobile={4} /></h2>
          <div className={`${wrap} mt-14 grid items-center gap-14 lg:grid-cols-[1.1fr_1fr]`}>
            <ol className="divide-y divide-line border-y border-line">
              {[["Your account", "Name, email and phone, each confirmed with a code"], ["Personal details", "Age, height, religion and where you live"], ["Education and career", "Income is optional and hidden by default"], ["Family", "The people around you"], ["Lifestyle", "Food, habits, hobbies and languages"], ["Partner preferences", "As open or as specific as you like"], ["Photos", "You choose who can see them"], ["Review", "Read it through, then send it to us"]].map(([a, b], i) => (
                <li key={a} className="grid grid-cols-[2.5rem_1fr] items-baseline gap-x-3 py-4 sm:grid-cols-[3.5rem_15rem_1fr]"><span className="num font-display text-2xl text-rose-ink">{i + 1}</span><span className="text-lg font-semibold">{a}</span><span className="col-start-2 text-muted sm:col-start-3">{b}</span></li>))}
            </ol>
            <Tilt className="mx-auto w-full max-w-md">
              <div className="overflow-hidden rounded-[2rem] bg-burgundy text-ivory shadow-[0_50px_80px_-40px_rgb(58_14_28/0.8)]">
                <div className="grid h-64 place-items-center bg-[radial-gradient(circle_at_65%_25%,#a3405c,#3a0e1c_72%)]"><Mark tone="gold" className="h-36 w-auto" /></div>
                <div className="p-7"><p className="font-display text-3xl">What others see</p>
                  <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">{[["Shown as", "First name or member ID"], ["Age", "Never your birth date"], ["Photos", "Everyone, accepted only, or no one"], ["Phone and email", "Never shown"]].map(([a, b]) => <div key={a}><dt className="text-sm text-gold">{a}</dt><dd className="leading-snug">{b}</dd></div>)}</dl>
                </div>
              </div>
            </Tilt>
          </div>
          <div className={`${wrap} mt-12`}><Link href="/register" className="btn btn-primary px-7 text-lg">Create your profile</Link></div>
        </section>

        <section id="featured" className="bg-ivory-deep py-24">
          <div className={wrap}>
            <h2 className="display max-w-[16ch] text-[clamp(2.8rem,7vw,7rem)] text-burgundy">Members who chose to be seen here</h2>
            <p className="mt-5 max-w-xl text-lg text-muted">Profiles are private. These members agreed to show a few details on this page. Everything else opens once you join.</p>
            {featured.length ? (
              <ul className="mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">{featured.map((f) => (
                <li key={f.display_id} className="border-t border-burgundy/25 py-6"><p className="font-display text-4xl text-burgundy">{ageFrom(f.date_of_birth)}, {f.city}</p><p className="mt-2">{f.occupation}. {f.qualification}.</p><Link href={`/dashboard/members/${f.display_id}`} className="link mt-3 inline-flex items-center gap-1">View {f.display_id}<ArrowUpRight size={16} aria-hidden="true" /></Link></li>))}</ul>
            ) : <p className="mt-10 border-t border-burgundy/25 pt-6 text-lg">No one is featured right now. <Link className="link" href="/register">Create your profile</Link> to see members who match your preferences.</p>}
          </div>
        </section>

        <section id="matches" className="py-24 sm:py-32">
          <div className={wrap}>
            <h2 className="display text-[clamp(3rem,9.5vw,10rem)] text-burgundy">You set the terms. See what moves.</h2>
            <div className="mt-14"><PreferenceDemo weights={[...w]} /></div>
          </div>
        </section>

        <section className="dark-stage bg-burgundy py-24 text-ivory sm:py-32">
          <h2><Bleed text="Quiet, careful and yours" lines={2} mobile={3} className="text-gold" /></h2>
          <div className={`${wrap} mt-16 grid gap-x-14 gap-y-10 md:grid-cols-2`}>
            {[["A person reads every profile", "Nothing goes live automatically. Our team checks each profile and each photo, and writes back if something needs changing."],
              ["Contact details stay hidden", "Your phone number and email are never shown to members. You share them yourself, in chat, when you are ready."],
              ["One account, wherever you start", "Join from Facebook, WhatsApp or this page. It all leads to one profile that you control."],
              ["You can leave at any time", "Hide your profile with one switch, or delete your account from settings. Your profile disappears at once."]].map(([a, b]) => (
              <div key={a} className="border-t border-ivory/25 pt-5"><h3 className="text-3xl">{a}</h3><p className="mt-3 max-w-lg text-lg text-ivory/85">{b}</p></div>))}
          </div>
        </section>

        <section id="checks" className="py-24 sm:py-32">
          <div className={`${wrap} grid gap-12 lg:grid-cols-[1fr_1.2fr]`}>
            <div><h2 className="display text-[clamp(2.8rem,6.5vw,6.5rem)] text-burgundy">What “verified” really means</h2><p className="mt-6 max-w-md text-lg text-muted">A working phone number does not prove who someone is, so we show each check separately. Meet in public, and tell your family first.</p></div>
            <dl className="divide-y divide-line border-y border-line self-start">
              {[["Phone confirmed", "They entered a code sent to their number. Required."], ["Email confirmed", "They entered a code sent to their email. Required."], ["Profile reviewed", "Our team read the profile and looked at the photos. Required."], ["Identity verified", "Their identity document was checked through a verification provider. Optional, and the only check that earns the ID verified badge."]].map(([a, b]) => (
                <div key={a} className="grid gap-1 py-6 sm:grid-cols-[13rem_1fr] sm:gap-6"><dt className="text-xl font-semibold">{a}</dt><dd className="text-lg text-muted">{b}</dd></div>))}
            </dl>
          </div>
        </section>

        <section id="plans" className="bg-ivory-deep py-24 sm:py-32">
          <div className={wrap}>
            <h2 className="display text-[clamp(3rem,9vw,9.5rem)] text-burgundy">Start free. Stay as long as you like.</h2>
            <div className="mt-14 grid overflow-hidden rounded-3xl border border-burgundy/20 lg:grid-cols-3">
              {pl.map((p) => (
                <div key={p.code} className={`flex flex-col p-8 lg:p-10 ${p.code === "elite" ? "dark-stage bg-burgundy text-ivory" : p.code === "premium" ? "bg-[#fffdf9]" : "bg-ivory"} [&+&]:border-t [&+&]:border-burgundy/20 lg:[&+&]:border-l lg:[&+&]:border-t-0`}>
                  <h3 className="text-4xl">{p.name}</h3><p className={p.code === "elite" ? "mt-1 text-ivory/80" : "mt-1 text-muted"}>{p.tagline}</p>
                  <p className="num mt-6 font-display text-5xl">{Number(p.price) ? money(p.price, p.currency) : "Free"}</p><p className={p.code === "elite" ? "text-ivory/80" : "text-muted"}>{Number(p.price) ? `for ${p.duration_days} days, paid once` : "for as long as you like"}</p>
                  <ul className="mb-8 mt-6 space-y-2.5">{p.features.map((f) => <li key={f} className={`border-t pt-2.5 ${p.code === "elite" ? "border-ivory/20" : "border-line"}`}>{f}</li>)}</ul>
                  <Link href={p.code === "free" ? "/register" : "/dashboard/membership"} className={`btn mt-auto ${p.code === "elite" ? "btn-gold" : p.code === "premium" ? "btn-primary" : "btn-line"}`}>{p.code === "free" ? "Create your profile" : `Choose ${p.name}`}</Link>
                </div>))}
            </div>
            <p className="mt-5 text-muted">Memberships do not renew on their own. We remind you before one ends.</p>
          </div>
        </section>

        <section id="stories" className="py-24 sm:py-32">
          <div className={wrap}>
            <h2 className="display text-[clamp(3rem,9vw,9.5rem)] text-burgundy">{told.length ? "They met here" : "The first story could be yours"}</h2>
            {told.length ? <div className="mt-12 grid gap-10 md:grid-cols-2">{told.map((s) => <article key={s.id} className="border-t border-burgundy/25 pt-6"><h3 className="text-4xl text-burgundy">{s.names}</h3>{s.place && <p className="text-muted">{s.place}</p>}<p className="mt-4 whitespace-pre-line text-lg">{s.body}</p></article>)}</div>
              : <p className="mt-6 max-w-xl text-lg text-muted">We only publish stories from real couples who have given written permission. When there are some to tell, they will be here.</p>}
            {quotes.length > 0 && <><h2 className="title mt-20 text-burgundy">What members say</h2><div className="mt-6 grid gap-8 md:grid-cols-3">{quotes.map((q) => <blockquote key={q.id} className="border-t border-line pt-5"><p className="font-display text-2xl leading-snug">{q.body}</p><footer className="mt-4 text-muted">{q.names}{q.place ? `, ${q.place}` : ""}</footer></blockquote>)}</div></>}
          </div>
        </section>

        <section id="questions" className="border-t border-line py-24">
          <div className={`${wrap} grid gap-12 lg:grid-cols-[1fr_1.5fr]`}>
            <h2 className="display text-[clamp(2.8rem,6vw,6rem)] text-burgundy">Questions people ask first</h2>
            <div className="divide-y divide-line border-y border-line self-start">
              {[["Who can see my profile?", "Only members whose own profiles have been approved. Your profile never appears in Google or any other search engine."],
                ["Can a parent or sibling create the profile?", "They can help you fill it in, but the account should use your own phone number, and you must agree to it. Everyone on the site must be 18 or older."],
                ["Does the match percentage mean we will be happy together?", "No. It only compares what you asked for with what the other person wrote. Use it to decide who to read about first."],
                ["Do you post on my Facebook?", "Never. If you log in with Facebook we receive your name and email. We never see your password."],
                ["How do I pay?", "By card or local bank and wallet options through PayHere, a Sri Lankan payment gateway. We never see or store your card number."],
                ["What if someone behaves badly?", "Report or block them from their profile. Blocking takes effect immediately, and our team reads every report."]].map(([q, a]) => (
                <details key={q} className="group py-1"><summary className="flex min-h-14 list-none items-center justify-between gap-4 text-xl font-semibold">{q}<span aria-hidden="true" className="font-display text-3xl text-rose-ink transition-transform group-open:rotate-45">+</span></summary><p className="max-w-2xl pb-5 text-lg text-muted">{a}</p></details>))}
            </div>
          </div>
        </section>

        <section id="contact" className="bg-ivory-deep py-24">
          <div className={`${wrap} grid gap-12 lg:grid-cols-2`}>
            <div><h2 className="display text-[clamp(2.8rem,7vw,7rem)] text-burgundy">Talk to a person</h2>
              <div className="mt-6 space-y-2 text-lg">{c.contact_email && <p><a className="link" href={`mailto:${c.contact_email}`}>{c.contact_email}</a></p>}{c.contact_phone && <p><a className="link" href={`tel:${c.contact_phone.replace(/\s/g, "")}`}>{c.contact_phone}</a></p>}{c.contact_address && <p className="whitespace-pre-line text-muted">{c.contact_address}</p>}</div>
              {wa && <a href={wa} target="_blank" rel="noopener" className="btn btn-line mt-6"><MessageCircle size={18} aria-hidden="true" />Message us on WhatsApp</a>}</div>
            <ContactForm />
          </div>
        </section>
      </main>

      <footer className="dark-stage overflow-hidden bg-night pt-16 text-ivory">
        <div className={`${wrap} flex flex-wrap items-start justify-between gap-10`}>
          <Mark tone="gold" className="h-24 w-auto" />
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-14 gap-y-1 sm:grid-cols-3">
            {[["/register", "Create your profile"], ["/login", "Log in"], ["/#contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/safety", "Staying safe"]].map(([a, b]) => <Link key={a} href={a} className="py-2 hover:text-gold">{b}</Link>)}
            {social.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noopener" className="py-2 hover:text-gold">{n}</a>)}
          </nav>
        </div>
        <p aria-hidden="true" className="mt-10 text-gold/90"><span className="bleed-line" style={{ fontSize: fitLines(site.name, 1, 97, 200)[0].size }}>{site.name}</span></p>
        <p className={`${wrap} pb-8 pt-4 text-sm text-ivory/70`}>© {new Date().getFullYear()} {site.name}. For adults aged 18 and over.</p>
      </footer>
      {wa && <a href={source === "whatsapp" ? whatsappLink(`${joinText} I came from a WhatsApp campaign.`)! : wa} target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp" className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-full bg-[#1f7a4d] text-white shadow-xl hover:bg-[#185f3c]"><MessageCircle size={26} aria-hidden="true" /></a>}
    </>
  );
}

function ContactForm() {
  return (
    <ActionForm action={sendContact} className="space-y-5" resetOnOk>
      <Input name="name" label="Your name" autoComplete="name" /><Input name="email" label="Email" type="email" autoComplete="email" />
      <Area name="message" label="How can we help?" rows={5} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
      <Submit busy="Sending…">Send message</Submit>
    </ActionForm>
  );
}
