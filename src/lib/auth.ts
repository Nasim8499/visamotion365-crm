import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, roles } from "@/db/schema";

export const COOKIE = "vm365_session";
const SESSION_DAYS = 7;

export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  const key = scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export function verifyPassword(pw: string, stored: string): boolean {
  const [scheme, saltHex, keyHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = scryptSync(pw, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(expected, actual);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const h = await headers();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await db.insert(sessions).values({ id: sha(token), userId, expiresAt, userAgent: h.get("user-agent")?.slice(0, 200) ?? null });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: h.get("x-forwarded-proto") === "https",
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha(token)));
  jar.delete(COOKIE);
}

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
  clientId: string | null;
  permissions: string[];
};

export const getUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      role: users.role,
      clientId: users.clientId,
      permissions: roles.permissions,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(roles, eq(roles.key, users.role))
    .where(and(eq(sessions.id, sha(token)), gt(sessions.expiresAt, new Date()), eq(users.active, true)))
    .limit(1);
  return rows[0] ?? null;
});

export function can(user: SessionUser, perm: string): boolean {
  return user.role === "super_admin" || user.permissions.includes(perm);
}
export const isStaff = (u: SessionUser) => u.role !== "client";

export async function requireUser(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect("/login");
  return u;
}

/** Staff-only gate. Redirects clients to the portal and unauthorised staff to /forbidden. */
export async function requireStaff(perm?: string): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role === "client") redirect("/portal");
  if (perm && !can(u, perm)) redirect("/forbidden");
  return u;
}

export async function requireClient(): Promise<SessionUser & { clientId: string }> {
  const u = await requireUser();
  if (u.role !== "client") redirect("/dashboard");
  if (!u.clientId) redirect("/forbidden");
  return u as SessionUser & { clientId: string };
}

// Simple in-memory brute-force throttle (per email, 8 attempts / 10 minutes)
const attempts = new Map<string, { n: number; t: number }>();
export function throttled(key: string): boolean {
  const a = attempts.get(key);
  if (!a || Date.now() - a.t > 600000) return false;
  return a.n >= 8;
}
export function recordFailure(key: string) {
  const a = attempts.get(key);
  if (!a || Date.now() - a.t > 600000) attempts.set(key, { n: 1, t: Date.now() });
  else a.n++;
}
export function clearFailures(key: string) {
  attempts.delete(key);
}
