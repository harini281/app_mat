import { height, money } from "@/lib/format";
import { key, SECTIONS, type Field, type SectionKey } from "@/lib/sections";
export function show(f: Field, v: unknown): string {
  if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) return "";
  if (Array.isArray(v)) return v.join(", ");
  if (f.name.startsWith("height")) return height(Number(v));
  if (f.name === "monthly_income") return money(v as string);
  if (f.name === "gender") return v === "male" ? "Male" : "Female";
  return String(v);
}
export function Summary({ section, row, blank = "Not answered" }: { section: SectionKey; row: Record<string, unknown>; blank?: string }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{(SECTIONS[section].fields as Field[]).map((f) => { const t = show(f, row[key(f)]); return (
      <div key={f.name} className={f.wide ? "sm:col-span-2" : ""}><dt className="text-sm text-muted">{f.label}</dt><dd className={`whitespace-pre-line ${t ? "font-medium" : f.required ? "font-medium text-bad" : "text-muted"}`}>{t || (f.required ? "Needed" : blank)}</dd></div>); })}</dl>
  );
}
