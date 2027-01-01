"use client";
import { useState } from "react";
import { MatchRings } from "@/components/ui";
import { score, type Prefs, type Side, type Weight } from "@/lib/match";

const none: Prefs = { age_min: null, age_max: null, height_min: null, height_max: null, countries: [], cities: [], education: [], occupations: [], religions: [], marital_statuses: [], outlook: [] };
const me: Side = { age: 27, height_cm: 160, country: "Sri Lanka", city: "Kandy", qualification: "Bachelor's degree", occupation: "Education", religion: "Hindu", marital_status: "Never married", food: "Vegetarian", smoking: "Never", drinking: "Never", outlook: [] };
const them: Side = { age: 31, height_cm: 176, country: "Sri Lanka", city: "Colombo", qualification: "Master's degree", occupation: "Engineering", religion: "Hindu", marital_status: "Never married", food: "Everything", smoking: "Never", drinking: "Never", outlook: ["Family comes first", "Loves to travel"] };
const asks: { label: string; set: Partial<Prefs> }[] = [
  { label: "Aged 27 to 32", set: { age_min: 27, age_max: 32 } }, { label: "Lives in Kandy", set: { countries: ["Sri Lanka"], cities: ["Kandy"] } },
  { label: "Has a degree or higher", set: { education: ["Bachelor's degree", "Master's degree", "Doctorate"] } }, { label: "Works in healthcare", set: { occupations: ["Healthcare"] } },
  { label: "Hindu", set: { religions: ["Hindu"] } }, { label: "Never married", set: { marital_statuses: ["Never married"] } }, { label: "Family comes first", set: { outlook: ["Family comes first"] } },
];

/** Runs the same scoring code the product uses, on an invented example. */
export function PreferenceDemo({ weights }: { weights: Weight[] }) {
  const [on, setOn] = useState([0, 2, 3, 5]);
  const prefs = on.reduce<Prefs>((p, i) => ({ ...p, ...asks[i].set }), none);
  const m = score(me, them, prefs, weights.filter((w) => w.criterion !== "lifestyle"));
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
      <fieldset>
        <legend className="mb-4 text-lg font-semibold">Choose what matters to you</legend>
        <div className="flex flex-wrap gap-2.5">{asks.map((a, i) => (
          <label key={a.label} className="chip min-h-12 px-5 text-base"><input type="checkbox" className="sr-only" checked={on.includes(i)} onChange={() => setOn(on.includes(i) ? on.filter((x) => x !== i) : [...on, i])} />{a.label}</label>))}</div>
        <p className="mt-6 max-w-md text-muted">The percentage covers only what you ask for. It is a guide to start from, never a promise about how two people will get on.</p>
      </fieldset>
      <div className="glass-light rounded-3xl p-6 sm:p-9" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-4 sm:flex-nowrap"><div className="min-w-0"><p className="font-display text-3xl text-burgundy">An example member</p><p className="text-muted">31, engineer in Colombo. Invented for this demo.</p></div>
          <div className="w-36 shrink-0 origin-left scale-110 sm:origin-right"><MatchRings percent={m.percent} size={92} /></div></div>
        <div className="mt-7 grid gap-6 sm:grid-cols-2">
          <div><p className="font-semibold text-good">What fits</p><ul className="mt-2 space-y-1.5">{m.matches.map((l) => <li key={l.criterion}>{l.label}: {l.note}</li>)}{!m.matches.length && <li className="text-muted">Nothing chosen yet</li>}</ul></div>
          <div><p className="font-semibold text-rose-ink">What differs</p><ul className="mt-2 space-y-1.5">{m.differences.map((l) => <li key={l.criterion}>{l.label}: {l.note}</li>)}{!m.differences.length && <li className="text-muted">No differences</li>}</ul></div>
        </div>
      </div>
    </div>
  );
}
