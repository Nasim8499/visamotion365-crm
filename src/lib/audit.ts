import { headers } from "next/headers";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, notifications, roles, settings, users } from "@/db/schema";

type Actor = { id: string; name: string } | null;

export async function audit(
  user: Actor,
  action: string,
  entity?: string,
  entityId?: string,
  details?: Record<string, unknown>,
) {
  let ip: string | null = null;
  try {
    const h = await headers();
    ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  } catch {
    /* outside request */
  }
  await db.insert(auditLogs).values({
    userId: user?.id ?? null,
    userName: user?.name ?? "System",
    action,
    entity: entity ?? null,
    entityId: entityId ?? null,
    details: details ?? null,
    ip,
  });
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return r[0] ? (r[0].value as T) : fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function notify(userIds: (string | null | undefined)[], title: string, body?: string, link?: string) {
  const ids = [...new Set(userIds.filter((x): x is string => !!x))];
  if (!ids.length) return;
  await db.insert(notifications).values(ids.map((userId) => ({ userId, title, body: body ?? null, link: link ?? null })));
}

/** Notify all active staff whose role holds `perm`. */
export async function notifyStaffWith(perm: string, title: string, body?: string, link?: string, excludeId?: string) {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(roles, eq(roles.key, users.role))
    .where(
      and(
        eq(users.active, true),
        sql`(${users.role} = 'super_admin' or ${roles.permissions} @> ${JSON.stringify([perm])}::jsonb)`,
        sql`${users.role} <> 'client'`,
      ),
    );
  await notify(rows.map((r) => r.id).filter((i) => i !== excludeId), title, body, link);
}

export async function notifyClientUsers(clientId: string | null | undefined, title: string, body?: string, link?: string) {
  if (!clientId) return;
  const rows = await db.select({ id: users.id }).from(users).where(and(eq(users.clientId, clientId), eq(users.active, true)));
  await notify(rows.map((r) => r.id), title, body, link);
}

export { inArray };
