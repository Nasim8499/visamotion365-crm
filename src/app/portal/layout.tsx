import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireClient } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { ShellNav, type NavItem } from "@/components/shell-nav";
import { Avatar } from "@/components/ui";

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const user = await requireClient();
  const [{ n: unread }] = await db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));
  const items: NavItem[] = [
    { href: "/portal", label: "Overview", icon: "home" },
    { href: "/portal/profile", label: "My Profile", icon: "profile" },
    { href: "/portal/services", label: "Visa Services", icon: "services" },
    { href: "/portal/notifications", label: "Notifications", icon: "notifications", badge: unread },
  ];
  return (
    <div className="min-h-screen lg:pl-[17.5rem]">
      <ShellNav items={items} tabs={items} subtitle="Client portal" />
      <header className="glass sticky top-3 z-20 mx-3 mt-3 flex items-center justify-between gap-3 rounded-full py-2 pl-16 pr-3 lg:ml-0 lg:mr-6 lg:pl-5">
        <p className="truncate text-sm text-slate-500">
          Welcome back, <span className="font-semibold text-slate-900">{user.name}</span>
        </p>
        <div className="flex items-center gap-2">
          <Link href="/portal/profile" aria-label="Profile">
            <Avatar name={user.name} size={36} />
          </Link>
          <form action={logoutAction}>
            <button className="btn btn-sm h-10 w-10 !p-0" aria-label="Sign out" title="Sign out">
              <LogOut size={17} />
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-6 lg:pl-0 lg:pr-6 lg:pb-10">{children}</main>
    </div>
  );
}
