import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireClient } from "@/lib/auth";
import { timeAgo } from "@/lib/utils";
import { markAllRead, markNotificationRead } from "@/app/actions/ops";
import { Card, Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications · VisaMOTION365" };

export default async function PortalNotifications() {
  const user = await requireClient();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(100);
  const unread = rows.filter((r) => !r.read).length;
  return (
    <>
      <PageHeader title="Notifications" subtitle={`${unread} unread`} actions={unread > 0 && <form action={markAllRead}><button className="btn">Mark all as read</button></form>} />
      <Card>
        {rows.length === 0 ? <Empty title="No notifications" text="Status updates, document reviews and appointments will appear here." /> : (
          <ul className="space-y-2">
            {rows.map((n) => (
              <li key={n.id} className={`flex items-start gap-3 rounded-2xl p-3.5 ${n.read ? "bg-white/40" : "bg-indigo-50/80 ring-1 ring-indigo-100"}`}>
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.read ? "bg-slate-300" : "bg-indigo-600"}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : n.title}</p>
                  {n.body && <p className="text-sm text-slate-600">{n.body}</p>}
                  <p className="text-xs text-slate-400">{timeAgo(n.createdAt)}</p>
                </div>
                {!n.read && <form action={markNotificationRead}><input type="hidden" name="id" value={n.id} /><button className="btn btn-sm">Mark read</button></form>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
