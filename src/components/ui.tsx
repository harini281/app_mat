import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Mark } from "./logo";
import { site } from "@/lib/site";

export function Brand({ tone = "burgundy", href = "/", compact = false }: { tone?: "burgundy" | "gold"; href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-3" aria-label={`${site.name} home`}>
      <Mark tone={tone} className={compact ? "h-9 w-auto" : "h-11 w-auto"} />
      {!compact && <span className={`whitespace-nowrap font-display text-base leading-none sm:text-xl ${tone === "gold" ? "text-ivory" : "text-burgundy"}`}>{site.name}</span>}
    </Link>
  );
}

/** Two rings that overlap more the closer the match. Used wherever a percentage appears. */
export function MatchRings({ percent, size = 64, tone = "light" }: { percent: number | null; size?: number; tone?: "light" | "dark" }) {
  const id = useId(), v = percent ?? 0, gap = 24 - (v / 100) * 13;
  const a = 32 - gap / 2, b = 32 + gap / 2;
  return (
    <span className="inline-flex items-center gap-2.5" role="img" aria-label={percent === null ? "No preferences to compare yet" : `${percent} percent match with your preferences`}>
      <svg viewBox="4 10 56 30" width={size} height={size * 0.535} aria-hidden="true">
        <clipPath id={id}><circle cx={a} cy="25" r="12" /></clipPath>
        <circle cx={b} cy="25" r="12" fill={tone === "dark" ? "#D6B46A" : "#B76E79"} opacity={percent === null ? 0 : 0.85} clipPath={`url(#${id})`} />
        <circle cx={a} cy="25" r="12" fill="none" stroke="#D6B46A" strokeWidth="2.4" /><circle cx={b} cy="25" r="12" fill="none" stroke={tone === "dark" ? "#F3D9D2" : "#641C32"} strokeWidth="2.4" />
      </svg>
      <span className="num text-lg font-semibold">{percent === null ? "Not set" : `${percent}%`}</span>
    </span>
  );
}
export function PageHead({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl"><h1 className="title text-burgundy">{title}</h1>{lead && <p className="mt-2 text-muted">{lead}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="panel px-6 py-12 text-center">
      <MatchRingsGlyph /><h2 className="mt-4 text-2xl text-burgundy">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{children}</p>
      {action && <Link href={action.href} className="btn btn-primary mt-6">{action.label}</Link>}
    </div>
  );
}
const MatchRingsGlyph = () => (
  <svg viewBox="0 0 60 30" width="72" className="mx-auto" aria-hidden="true"><g fill="none" strokeWidth="1.8"><circle cx="21" cy="15" r="13" stroke="#D6B46A" /><circle cx="39" cy="15" r="13" stroke="#B76E79" /></g></svg>
);
export function Notice({ tone = "warn", children }: { tone?: "good" | "warn" | "bad"; children: ReactNode }) {
  const c = { good: "border-[#a9cdb7] bg-[#eef7f1]", warn: "border-[#e3c987] bg-[#fdf5df]", bad: "border-[#e5b2ab] bg-[#fdf0ee]" }[tone];
  return <div role="status" className={`rounded-xl border px-4 py-3 ${c}`}>{children}</div>;
}
export function Meter({ value, label }: { value: number; label: string }) {
  return <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 overflow-hidden rounded-full bg-ivory-deep"><div className="h-full rounded-full bg-gold" style={{ width: `${value}%` }} /></div>;
}
