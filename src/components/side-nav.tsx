"use client";
import { Bell, Bookmark, CreditCard, Eye, Gem, Heart, Home, LogOut, Menu, MessageCircle, Pencil, Search, Send, Settings, Shield, SlidersHorizontal, Sparkles, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { logout } from "@/actions/auth";
import { Brand } from "./ui";

type Counts = { interests: number; messages: number; notifications: number };
const items = [["/dashboard", "Dashboard", Home], ["/dashboard/profile", "My profile", User], ["/dashboard/profile/edit/personal", "Edit profile", Pencil], ["/dashboard/preferences", "Partner preferences", SlidersHorizontal],
  ["/dashboard/matches", "Find matches", Search], ["/dashboard/recommended", "Recommended matches", Sparkles], ["/dashboard/shortlisted", "Shortlisted profiles", Bookmark], ["/dashboard/interests/received", "Interests received", Heart, "interests"], ["/dashboard/interests/sent", "Interests sent", Send],
  ["/dashboard/viewers", "Who viewed my profile", Eye], ["/dashboard/messages", "Messages", MessageCircle, "messages"], ["/dashboard/notifications", "Notifications", Bell, "notifications"], ["/dashboard/membership", "Membership plans", Gem], ["/dashboard/payments", "Payments", CreditCard], ["/dashboard/privacy", "Privacy settings", Shield], ["/dashboard/settings", "Account settings", Settings]] as const;

const Count = ({ n }: { n: number }) => (n ? <span className="num ml-auto grid min-w-6 place-items-center rounded-full bg-gold px-1.5 text-sm font-bold text-night">{n > 99 ? "99+" : n}<span className="sr-only"> new</span></span> : null);
export function SideNav({ counts }: { counts: Counts }) {
  const path = usePathname(), dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { dlg.current?.close(); }, [path]);
  const active = (h: string) => (h === "/dashboard" || h === "/dashboard/profile" ? path === h : path.startsWith(h.replace("/personal", "")));
  const list = (
    <ul className="space-y-0.5">{items.map(([h, l, I, k]) => <li key={h}><Link href={h} aria-current={active(h) ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 ${active(h) ? "bg-ivory/15 font-semibold text-white" : "text-ivory/85 hover:bg-ivory/10"}`}><I size={18} aria-hidden="true" />{l}{k && <Count n={counts[k]} />}</Link></li>)}
      <li><form action={logout}><button className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2 text-ivory/85 hover:bg-ivory/10"><LogOut size={18} aria-hidden="true" />Log out</button></form></li></ul>
  );
  const tabs = [["/dashboard", "Home", Home, 0], ["/dashboard/matches", "Find", Search, 0], ["/dashboard/interests/received", "Interests", Heart, counts.interests], ["/dashboard/messages", "Chats", MessageCircle, counts.messages]] as const;
  return (
    <>
      <aside className="dark-stage no-print hidden overflow-y-auto bg-burgundy px-4 py-6 text-ivory lg:sticky lg:top-0 lg:block lg:h-svh"><div className="mb-7 px-2"><Brand tone="gold" href="/dashboard" /></div><nav aria-label="Dashboard">{list}</nav></aside>
      <header className="dark-stage no-print flex items-center justify-between bg-burgundy px-4 py-2.5 text-ivory lg:hidden"><Brand tone="gold" href="/dashboard" /><Link href="/dashboard/notifications" className="relative grid size-11 place-items-center" aria-label={`Notifications, ${counts.notifications} new`}><Bell size={22} />{counts.notifications > 0 && <span className="absolute right-2 top-2 size-2.5 rounded-full bg-gold" />}</Link></header>
      <nav aria-label="Quick links" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-[#fffdf9]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {tabs.map(([h, l, I, n]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.82rem] ${path === h ? "font-bold text-burgundy" : "text-muted"}`}><I size={21} aria-hidden="true" />{l}{n > 0 && <span className="num absolute right-[22%] top-1.5 rounded-full bg-burgundy px-1.5 text-xs font-bold text-white">{n}</span>}</Link>)}
        <button type="button" onClick={() => dlg.current?.showModal()} className="flex min-h-16 flex-col items-center justify-center gap-1 text-[0.82rem] text-muted"><Menu size={21} aria-hidden="true" />More</button></nav>
      <dialog ref={dlg} aria-label="Menu" onClick={(e) => { if (e.target === dlg.current) dlg.current.close(); }} className="dark-stage m-0 ml-auto h-svh max-h-none w-[min(21rem,88vw)] bg-burgundy p-5 text-ivory"><div className="mb-4 flex justify-between"><span className="font-display text-2xl">Menu</span><button type="button" className="btn btn-sm" onClick={() => dlg.current?.close()}>Close</button></div>{list}</dialog>
    </>
  );
}
