"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, UserRound, Globe2, FileText, FolderLock, Kanban, CalendarDays, UserCog, Bell, BarChart3,
  Settings, ShieldCheck, Menu, X, Sparkles, Home, Briefcase, User as UserIcon,
} from "lucide-react";

const ICONS = {
  dashboard: LayoutDashboard, clients: Users, applicants: UserRound, countries: Globe2, applications: FileText, documents: FolderLock,
  tracking: Kanban, appointments: CalendarDays, staff: UserCog, notifications: Bell, reports: BarChart3, settings: Settings, admin: ShieldCheck,
  home: Home, services: Briefcase, profile: UserIcon,
} as const;
export type IconName = keyof typeof ICONS;
export type NavItem = { href: string; label: string; icon: IconName; badge?: number };

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-2">
      <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
        <Sparkles size={18} />
      </span>
      <span className="text-[1.05rem] font-semibold tracking-tight">
        Visa<span className="gradient-text">MOTION</span>365
      </span>
    </Link>
  );
}

function isActive(path: string, href: string) {
  return path === href || (href !== "/dashboard" && href !== "/portal" && path.startsWith(href + "/"));
}

function Links({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {items.map((it) => {
        const Icon = ICONS[it.icon];
        return (
          <Link key={it.href} href={it.href} data-active={isActive(path, it.href)} className="nav-item" onClick={onNavigate}>
            <Icon size={18} />
            <span className="flex-1">{it.label}</span>
            {!!it.badge && <span className="rounded-full bg-indigo-600 px-1.5 text-[0.65rem] font-bold text-white">{it.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function ShellNav({ items, tabs, subtitle }: { items: NavItem[]; tabs: NavItem[]; subtitle: string }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="glass fixed inset-y-3 left-3 z-30 hidden w-64 flex-col rounded-[1.75rem] p-3 lg:flex">
        <div className="py-3">
          <Logo />
          <p className="mt-1 px-3 text-[0.65rem] font-semibold uppercase tracking-widest text-slate-400">{subtitle}</p>
        </div>
        <div className="no-scrollbar flex-1 overflow-y-auto py-1">
          <Links items={items} />
        </div>
      </aside>

      {/* Mobile menu button + drawer */}
      <button onClick={() => setOpen(true)} aria-label="Open menu" className="btn btn-sm fixed left-3 top-3 z-40 h-11 w-11 !p-0 lg:hidden">
        <Menu size={20} />
      </button>
      <div className={`fixed inset-0 z-50 lg:hidden ${open ? "" : "pointer-events-none"}`}>
        <div className={`absolute inset-0 bg-slate-900/30 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <div className={`glass absolute inset-y-2 left-2 flex w-72 max-w-[85vw] flex-col rounded-[1.75rem] p-3 transition-transform duration-300 ${open ? "translate-x-0" : "-translate-x-[110%]"}`}>
          <div className="flex items-center justify-between py-2">
            <Logo />
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="btn btn-sm h-10 w-10 !p-0">
              <X size={18} />
            </button>
          </div>
          <div className="no-scrollbar flex-1 overflow-y-auto">
            <Links items={items} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="glass fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-[1.6rem] px-1 py-1.5 lg:hidden">
        {tabs.map((t) => {
          const Icon = ICONS[t.icon];
          const act = isActive(path, t.href);
          return (
            <Link key={t.href} href={t.href} className={`flex min-w-[3.6rem] flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[0.62rem] font-semibold transition ${act ? "bg-indigo-600/10 text-indigo-700" : "text-slate-500"}`}>
              <Icon size={20} />
              {t.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
