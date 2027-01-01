import { Bookmark, LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { toggleShortlist } from "@/actions/member";
import { height } from "@/lib/format";
import type { Card } from "@/lib/members";
import { InterestForm } from "./member-forms";
import { Submit } from "./form";
import { Mark } from "./logo";
import { MatchRings } from "./ui";

export function Portrait({ c, size = "thumb", className = "" }: { c: Pick<Card, "photoId" | "photoNote" | "name">; size?: "thumb" | "full"; className?: string }) {
  if (c.photoId) /* eslint-disable-next-line @next/next/no-img-element */ return <img src={`/api/photos/${c.photoId}?size=${size}`} alt={`${c.name}, profile photo`} loading="lazy" width={600} height={750} className={`object-cover ${className}`} />;
  return <div className={`grid place-items-center bg-[radial-gradient(circle_at_60%_25%,#8a2a48,#3a0e1c_75%)] text-center text-ivory ${className}`}><div className="p-4"><Mark tone="gold" className="mx-auto h-16 w-auto opacity-80" /><p className="mt-3 inline-flex items-center gap-1.5 text-sm">{c.photoNote === "private" ? <><LockKeyhole size={14} aria-hidden="true" />Photo is private</> : "No photo yet"}</p></div></div>;
}
export const ShortlistButton = ({ id, on, wide }: { id: string; on: boolean; wide?: boolean }) => (
  <form action={toggleShortlist}><input type="hidden" name="id" value={id} /><Submit busy={wide ? "Saving…" : "…"} className={`btn btn-sm ${on ? "bg-[#f2dde1] text-burgundy" : "btn-line"}`}><Bookmark size={16} fill={on ? "currentColor" : "none"} aria-hidden="true" />{on ? "Shortlisted" : "Shortlist"}</Submit></form>
);
export function MemberCard({ c, children }: { c: Card; children?: React.ReactNode }) {
  const href = `/dashboard/members/${c.displayId}`;
  return (
    <article className="glass-light flex flex-col overflow-hidden rounded-3xl">
      <Link href={href} className="relative block" tabIndex={-1} aria-hidden="true"><Portrait c={c} className="aspect-[4/5] w-full" />
        <span className="absolute left-3 top-3 flex gap-1.5">{c.isNew && <span className="tag bg-gold text-night">New</span>}</span></Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-2xl text-burgundy"><Link href={href}>{c.name}</Link></h3><p className="text-muted">{c.age} years{c.height ? `, ${height(c.height)}` : ""}</p></div>{c.idVerified && <span className="tag tag-good"><ShieldCheck size={14} aria-hidden="true" />ID verified</span>}</div>
        <p className="mt-3">{[c.occupation, c.qualification].filter(Boolean).join(". ")}</p><p className="text-muted">{[c.city, c.country].filter(Boolean).join(", ")}</p>
        <div className="mt-3"><MatchRings percent={c.match.percent} size={50} /></div>
        <div className="mt-auto flex flex-wrap gap-2 pt-5">{children ?? <><Link href={href} className="btn btn-primary btn-sm">View profile</Link><ShortlistButton id={c.id} on={c.shortlisted} /><InterestForm id={c.id} sent={c.sent} received={c.received} name={c.name} small /></>}</div>
      </div>
    </article>
  );
}
export const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{children}</div>;
