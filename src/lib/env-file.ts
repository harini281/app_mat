/** Updates values in the text of an env file, keeping every other line as it was. */
export function setEnv(text: string, values: Record<string, string>) {
  const left = new Map(Object.entries(values).map(([k, v]) => { if (/[\r\n]/.test(v)) throw new Error(`${k} must be one line`); return [k, /[\s#"'<>]/.test(v) ? JSON.stringify(v) : v] as const; }));
  const lines = text.split(/\r?\n/).filter((l, i, a) => l || i < a.length - 1).map((l) => { const k = l.match(/^([A-Z0-9_]+)=/)?.[1]; if (!k || !left.has(k)) return l; const v = left.get(k)!; left.delete(k); return `${k}=${v}`; });
  for (const [k, v] of left) lines.push(`${k}=${v}`);
  return lines.join("\n") + "\n";
}
export const getEnv = (text: string, k: string) => text.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1].trim().replace(/^"(.*)"$/, "$1") || "";
