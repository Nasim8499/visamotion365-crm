import Link from "next/link";
import type { ReactNode } from "react";
import { Bell, LogOut, Search } from "lucide-react";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { roleLabel } from "@/lib/constants";
import { logoutAction } from "@/app/actions/auth";
import { ShellNav, type NavItem } from "@/components/shell-nav";
import { Avatar } from "@/components/ui";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireStaff();
  const [{ n: unread }] = await db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));

  const all: (NavItem & { perm?: string })[] = [
    { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
    { href: "/clients", label: "Clients", icon: "clients", perm: "clients.view" },
    { href: "/applicants", label: "Applicants", icon: "applicants", perm: "applicants.view" },
    { href: "/countries", label: "Country Directory", icon: "countries" },
    { href: "/applications", label: "Visa Applications", icon: "applications", perm: "applications.view" },
    { href: "/documents", label: "Documentation", icon: "documents", perm: "documents.view" },
    { href: "/tracking", label: "Application Tracking", icon: "tracking", perm: "applications.view" },
    { href: "/appointments", label: "Appointments", icon: "appointments" },
    { href: "/staff", label: "Staff & Agents", icon: "staff", perm: "staff.view" },
    { href: "/notifications", label: "Notifications", icon: "notifications", badge: unread },
    { href: "/reports", label: "Reports & Analytics", icon: "reports", perm: "reports.view" },
    { href: "/settings", label: "Settings", icon: "settings" },
    { href: "/admin", label: "Admin Control Center", icon: "admin", perm: "audit.view" },
  ];
  const items = all.filter((i) => !i.perm || can(user, i.perm));
  const tabs: NavItem[] = [
    { href: "/dashboard", label: "Home", icon: "dashboard" },
    { href: "/applicants", label: "Applicants", icon: "applicants" },
    { href: "/applications", label: "Apps", icon: "applications" },
    { href: "/documents", label: "Docs", icon: "documents" },
    { href: "/notifications", label: "Alerts", icon: "notifications", badge: unread },
  ].filter((t) => items.some((i) => i.href === t.href)) as NavItem[];

  return (
    <div className="min-h-screen lg:pl-[17.5rem]">
      <ShellNav items={items} tabs={tabs} subtitle="Agency workspace" />
      <header className="glass sticky top-3 z-20 mx-3 mt-3 flex items-center gap-3 rounded-full py-2 pl-16 pr-3 lg:ml-0 lg:mr-6 lg:pl-4">
        <form action="/search" className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input name="q" placeholder="Search applicant, ID, passport, phone, country, status…" className="input !min-h-10 !rounded-full !border-transparent !bg-slate-100/70 !py-2 !pl-10 text-sm" aria-label="Global search" />
        </form>
        <Link href="/notifications" className="btn btn-sm relative h-10 w-10 !p-0" aria-label="Notifications">
          <Bell size={18} />
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[0.6rem] font-bold text-white">{unread}</span>}
        </Link>
        <Link href="/settings" className="hidden items-center gap-2 sm:flex">
          <Avatar name={user.name} size={36} />
          <span className="leading-tight">
            <span className="block text-sm font-semibold">{user.name}</span>
            <span className="block text-[0.68rem] text-slate-500">{roleLabel(user.role)}</span>
          </span>
        </Link>
        <form action={logoutAction}>
          <button className="btn btn-sm h-10 w-10 !p-0" aria-label="Sign out" title="Sign out">
            <LogOut size={17} />
          </button>
        </form>
      </header>
      <main className="mx-auto max-w-[1400px] px-4 pb-28 pt-6 lg:pl-0 lg:pr-6 lg:pb-10">{children}</main>
    </div>
  );
}
