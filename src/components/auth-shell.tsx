import type { ReactNode } from "react";
import { Mark } from "./logo";
import { Brand } from "./ui";
export function AuthShell({ title, lead, children, aside }: { title: string; lead?: ReactNode; children: ReactNode; aside?: string }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      <div className="dark-stage relative hidden overflow-hidden bg-[radial-gradient(circle_at_70%_20%,#8a2a48,#3a0e1c_60%,#1b050c)] p-12 text-ivory lg:flex lg:flex-col lg:justify-between">
        <Brand tone="gold" /><Mark tone="gold" className="absolute -bottom-24 -right-16 h-[72svh] w-auto opacity-[0.13]" />
        <p className="display relative max-w-[10ch] text-[clamp(4rem,7.6vw,8.5rem)]">{aside ?? "Your journey to forever"}</p>
      </div>
      <main id="main" className="flex flex-col px-5 py-6 sm:px-10 lg:justify-center lg:px-16">
        <div className="mb-10 lg:hidden"><Brand /></div>
        <div className="mx-auto w-full max-w-md"><h1 className="title text-burgundy">{title}</h1>{lead && <div className="mt-2 text-muted">{lead}</div>}<div className="mt-7">{children}</div></div>
      </main>
    </div>
  );
}
export const FacebookButton = ({ label }: { label: string }) => (
  <><a href="/api/auth/facebook" className="btn w-full bg-[#0b5fcc] text-white hover:bg-[#094fa9]"><svg viewBox="0 0 24 24" width="20" fill="currentColor" aria-hidden="true"><path d="M14 22v-8h2.8l.5-3.4H14V8.4c0-1 .4-1.8 1.9-1.8h1.6V3.7c-.3 0-1.3-.2-2.4-.2-2.5 0-4.1 1.5-4.1 4.2v2.9H8v3.4h3V22z" /></svg>{label}</a>
    <p className="my-6 flex items-center gap-4 text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or</p></>
);
