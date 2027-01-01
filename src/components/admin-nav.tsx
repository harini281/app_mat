"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminLogout } from "@/actions/admin";
import { Brand } from "./ui";
export function AdminNav({ items, name, role }: { items: { href: string; label: string; count?: number }[]; name: string; role: string }) {
  const path = usePathname();
  const list = <ul className="space-y-0.5">{items.map((i) => { const on = i.href === "/admin" ? path === i.href : path.startsWith(i.href); return <li key={i.href}><Link href={i.href} aria-current={on ? "page" : undefined} className={`flex min-h-10 items-center rounded-lg px-3 py-1.5 ${on ? "bg-ivory/15 font-semibold text-white" : "text-ivory/80 hover:bg-ivory/10"}`}>{i.label}{i.count ? <span className="num ml-auto rounded-full bg-gold px-2 text-sm font-bold text-night">{i.count}</span> : null}</Link></li>; })}</ul>;
  const who = <div className="mt-6 border-t border-ivory/15 px-3 pt-4 text-sm"><p className="font-semibold">{name}</p><p className="text-ivory/75">{role}</p><form action={adminLogout}><button className="mt-2 min-h-9 underline underline-offset-4">Log out</button></form></div>;
  return <><aside className="dark-stage no-print hidden overflow-y-auto bg-night px-4 py-6 text-ivory lg:sticky lg:top-0 lg:block lg:h-svh"><div className="mb-6 px-1"><Brand tone="gold" href="/admin" /></div><nav aria-label="Administration">{list}</nav>{who}</aside>
    <details key={path} className="dark-stage no-print bg-night text-ivory lg:hidden"><summary className="flex list-none items-center justify-between px-4 py-3"><span className="font-display text-xl">Administration</span><span className="btn btn-sm glass">Menu</span></summary><nav aria-label="Administration menu" className="px-3 pb-5">{list}{who}</nav></details></>;
}
