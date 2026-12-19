"use server";

import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { clients, users } from "@/db/schema";
import {
  clearFailures, createSession, destroySession, hashPassword, recordFailure, requireUser, throttled, verifyPassword, getUser,
} from "@/lib/auth";
import { audit, notifyStaffWith } from "@/lib/audit";
import { ensureCatalog } from "@/lib/seed";
import { isEmail, isUniqueViolation, t } from "@/lib/forms";
import { randomCode } from "@/lib/utils";
import type { FormState } from "@/components/form";

export async function loginAction(fd: FormData): Promise<FormState> {
  const email = t(fd, "email", 200).toLowerCase();
  const pw = String(fd.get("password") ?? "");
  if (!email || !pw) return { error: "Enter your email and password." };
  if (throttled(email)) return { error: "Too many failed attempts. Please wait a few minutes and try again." };
  const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!u || !u.active || !verifyPassword(pw, u.passwordHash)) {
    recordFailure(email);
    await audit(null, "auth.login_failed", "user", undefined, { email });
    return { error: "Invalid email or password." };
  }
  clearFailures(email);
  await createSession(u.id);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await audit({ id: u.id, name: u.name }, "auth.login", "user", u.id);
  redirect(u.role === "client" ? "/portal" : "/dashboard");
}

export async function setupAction(fd: FormData): Promise<FormState> {
  const [{ n }] = await db.select({ n: count() }).from(users);
  if (n > 0) return { error: "Setup has already been completed." };
  const name = t(fd, "name", 120);
  const email = t(fd, "email", 200).toLowerCase();
  const pw = String(fd.get("password") ?? "");
  if (name.length < 2) return { error: "Enter your full name." };
  if (!isEmail(email)) return { error: "Enter a valid email address." };
  if (pw.length < 8) return { error: "Password must be at least 8 characters." };
  await ensureCatalog();
  const [u] = await db.insert(users).values({ name, email, passwordHash: hashPassword(pw), role: "super_admin" }).returning();
  await createSession(u.id);
  await audit({ id: u.id, name: u.name }, "system.setup", "user", u.id);
  redirect("/dashboard");
}

export async function registerAction(fd: FormData): Promise<FormState> {
  const name = t(fd, "name", 120);
  const email = t(fd, "email", 200).toLowerCase();
  const phone = t(fd, "phone", 40);
  const pw = String(fd.get("password") ?? "");
  if (name.length < 2) return { error: "Enter your full name." };
  if (!isEmail(email)) return { error: "Enter a valid email address." };
  if (pw.length < 8) return { error: "Password must be at least 8 characters." };
  await ensureCatalog();
  let userId = "";
  try {
    const [c] = await db.insert(clients).values({ code: randomCode("CL", 6), name, email, phone: phone || null }).returning();
    const [u] = await db.insert(users).values({ name, email, phone: phone || null, passwordHash: hashPassword(pw), role: "client", clientId: c.id }).returning();
    userId = u.id;
    await notifyStaffWith("clients.view", "New client registered", `${name} created a portal account.`, `/clients/${c.id}`);
    await audit({ id: u.id, name }, "client.register", "client", c.id);
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "An account with this email already exists." };
    throw e;
  }
  await createSession(userId);
  redirect("/portal");
}

export async function logoutAction() {
  const u = await getUser();
  if (u) await audit(u, "auth.logout", "user", u.id);
  await destroySession();
  redirect("/login");
}

export async function changePasswordAction(fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  const [u] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  if (!u || !verifyPassword(current, u.passwordHash)) return { error: "Current password is incorrect." };
  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next !== confirm) return { error: "New passwords do not match." };
  await db.update(users).set({ passwordHash: hashPassword(next) }).where(eq(users.id, user.id));
  await audit(user, "auth.password_change", "user", user.id);
  return { ok: "Password updated." };
}

export async function updateProfileAction(fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = t(fd, "name", 120);
  if (name.length < 2) return { error: "Name is required." };
  await db.update(users).set({ name, phone: t(fd, "phone", 40) || null }).where(eq(users.id, user.id));
  await audit(user, "user.profile_update", "user", user.id);
  return { ok: "Profile saved." };
}
