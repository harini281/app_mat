import { createInterface } from "node:readline";
import { Writable } from "node:stream";
/** Asks questions in the terminal. Secrets are not shown while they are typed. */
let hide = false;
const out = new Writable({ write(chunk, _enc, done) { if (!hide) process.stdout.write(chunk); done(); } });
const rl = createInterface({ input: process.stdin, output: out, terminal: process.stdin.isTTY });
const lines = process.stdin.isTTY ? null : rl[Symbol.asyncIterator]();
export const ask = async (q: string, secret = false): Promise<string> => {
  process.stdout.write(q);
  if (lines) { const r = await lines.next(); process.stdout.write("\n"); return String(r.value ?? "").trim(); }
  hide = secret; const a = await new Promise<string>((ok) => rl.question("", ok)); hide = false; if (secret) process.stdout.write("\n"); return a.trim();
};
export const stop = (m: string): never => { console.error(`\nStopped: ${m}`); process.exit(1); };
export const finish = () => rl.close();
