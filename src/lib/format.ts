export const ageFrom = (dob: Date | string, now = new Date()) => {
  const d = new Date(dob);
  let a = now.getUTCFullYear() - d.getUTCFullYear();
  if (now.getUTCMonth() < d.getUTCMonth() || (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate())) a--;
  return a;
};
export const feet = (cm: number) => { const i = Math.round(cm / 2.54); return `${Math.floor(i / 12)}'${i % 12}"`; };
export const height = (cm: number) => `${cm} cm (${feet(cm)})`;
export const money = (n: number | string, currency = "LKR") =>
  `${currency === "LKR" ? "Rs." : currency} ${Number(n).toLocaleString("en-LK", { minimumFractionDigits: Number(n) % 1 ? 2 : 0 })}`;
const tz = "Asia/Colombo";
export const date = (d: Date | string | null) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: tz }) : "";
export const dateTime = (d: Date | string | null) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: tz }) : "";
/** Accepts local Sri Lankan numbers (077 123 4567) and international ones (+44...). */
export function normalisePhone(raw: string) {
  const s = raw.replace(/[\s()\-.]/g, "");
  const n = s.startsWith("+") ? s : s.startsWith("00") ? `+${s.slice(2)}` : /^0\d{9}$/.test(s) ? `+94${s.slice(1)}` : /^94\d{9}$/.test(s) ? `+${s}` : s;
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : null;
}
export const maskPhone = (p: string) => `${p.slice(0, 5)}${"•".repeat(Math.max(0, p.length - 8))}${p.slice(-3)}`;
export function publicName(p: { full_name: string; display_id: string; name_visibility: string }) {
  if (p.name_visibility === "full") return p.full_name;
  if (p.name_visibility === "first") return p.full_name.split(/\s+/)[0];
  return p.display_id;
}
/** Only same-site paths are allowed as redirect targets. */
export const safeNext = (n: unknown, fallback = "/dashboard") =>
  typeof n === "string" && /^\/(?![/\\])[\w\-/?=&%.]*$/.test(n) ? n : fallback;
