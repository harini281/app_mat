import { Brand } from "./ui";
export function ProsePage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return <><header className="mx-auto max-w-5xl px-5 py-6"><Brand /></header><main id="main" className="mx-auto max-w-5xl px-5 pb-24 pt-8"><h1 className="display text-[clamp(3rem,10vw,8rem)] text-burgundy">{title}</h1>{updated && <p className="mt-4 text-muted">Last updated {updated}</p>}<div className="mt-10 max-w-2xl text-lg [&_h2]:mb-2 [&_h2]:mt-10 [&_h2]:text-3xl [&_h2]:text-burgundy [&_li]:mb-2 [&_p]:mb-4 [&_ul]:list-disc [&_ul]:pl-6">{children}</div></main></>;
}
