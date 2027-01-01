import widths from "./display-widths.json";
const em = (s: string) => [...s].reduce((n, c) => n + ((widths as Record<string, number>)[c] ?? 0.6), 0);

/** Breaks a headline into lines and sizes each one to fill the screen width, capped by screen height. */
export function fitLines(text: string, count: number, fillVw: number, maxSvh: number) {
  const words = text.trim().split(/\s+/), n = Math.min(count, words.length);
  let best: { lines: string[]; cost: number } | null = null;
  const walk = (i: number, left: number, acc: string[]) => {
    if (left === 1) {
      const lines = [...acc, words.slice(i).join(" ")], w = lines.map(em), avg = w.reduce((a, b) => a + b, 0) / w.length;
      const cost = w.reduce((a, b) => a + (b - avg) ** 2, 0);
      if (!best || cost < best.cost) best = { lines, cost };
      return;
    }
    for (let j = i + 1; j <= words.length - left + 1; j++) walk(j, left - 1, [...acc, words.slice(i, j).join(" ")]);
  };
  walk(0, n, []);
  const lines = best!.lines, total = lines.reduce((s, l) => s + 1 / em(l), 0) * 0.84;
  return lines.map((line) => ({ line, size: `min(${(fillVw / em(line)).toFixed(2)}vw, ${(maxSvh / em(line) / total).toFixed(2)}svh)` }));
}
