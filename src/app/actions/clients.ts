"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants, clients, documents, users } from "@/db/schema";
import { hashPassword, requireStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { isEmail, isUniqueViolation, isUuid, t, tn } from "@/lib/forms";
import { removeFile } from "@/lib/storage";
import { randomCode } from "@/lib/utils";
import type { FormState } from "@/components/form";

export async function saveClient(fd: FormData): Promise<FormState> {
  const user = await requireStaff("clients.manage");
  const id = t(fd, "id");
  const name = t(fd, "name", 120);
  const email = t(fd, "email", 200).toLowerCase();
  if (name.length < 2) return { error: "Client name is required." };
  if (email && !isEmail(email)) return { error: "Enter a valid email address." };
  const values = { name, email: email || null, phone: tn(fd, "phone", 40), company: tn(fd, "company", 120), address: tn(fd, "address", 400), notes: tn(fd, "notes", 2000) };
  const createLogin = fd.get("createLogin") === "on";
  const password = String(fd.get("password") ?? "");
  if (!id && createLogin) {
    if (!email) return { error: "An email is required to create a portal login." };
    if (password.length < 8) return { error: "Portal password must be at least 8 characters." };
  }
  let clientId = id;
  try {
    if (id) {
      if (!isUuid(id)) return { error: "Invalid client." };
      await db.update(clients).set(values).where(eq(clients.id, id));
      await audit(user, "client.update", "client", id, { name });
    } else {
      const [c] = await db.insert(clients).values({ ...values, code: randomCode("CL", 6), createdBy: user.id }).returning();
      clientId = c.id;
      await audit(user, "client.create", "client", c.id, { name });
      if (createLogin) {
        await db.insert(users).values({ name, email, phone: values.phone, passwordHash: hashPassword(password), role: "client", clientId: c.id });
        await audit(user, "client.login_create", "client", c.id);
      }
    }
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "A portal account with this email already exists." };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/clients/${clientId}`);
}

export async function saveClientLogin(fd: FormData): Promise<FormState> {
  const user = await requireStaff("clients.manage");
  const clientId = t(fd, "clientId");
  const email = t(fd, "email", 200).toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!isUuid(clientId)) return { error: "Invalid client." };
  if (!isEmail(email)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const [c] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
  if (!c) return { error: "Client not found." };
  const [existing] = await db.select().from(users).where(eq(users.clientId, clientId)).limit(1);
  try {
    if (existing) {
      await db.update(users).set({ email, passwordHash: hashPassword(password), active: true }).where(eq(users.id, existing.id));
      await audit(user, "client.login_reset", "client", clientId);
    } else {
      await db.insert(users).values({ name: c.name, email, phone: c.phone, passwordHash: hashPassword(password), role: "client", clientId });
      await audit(user, "client.login_create", "client", clientId);
    }
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That email is already used by another account." };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: existing ? "Portal login updated." : "Portal login created. Share the credentials securely with the client." };
}

export async function toggleClientLogin(fd: FormData) {
  const user = await requireStaff("clients.manage");
  const id = t(fd, "userId");
  if (!isUuid(id)) return;
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u || u.role !== "client") return;
  await db.update(users).set({ active: !u.active }).where(eq(users.id, id));
  await audit(user, u.active ? "client.login_disable" : "client.login_enable", "user", id);
  revalidatePath("/", "layout");
}

export async function deleteClient(fd: FormData) {
  const user = await requireStaff("clients.manage");
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  const docs = await db
    .select({ p: documents.storagePath })
    .from(documents)
    .innerJoin(applicants, eq(applicants.id, documents.applicantId))
    .where(eq(applicants.clientId, id));
  const photos = await db.select({ p: applicants.photoPath }).from(applicants).where(eq(applicants.clientId, id));
  await db.delete(users).where(eq(users.clientId, id));
  await db.delete(clients).where(eq(clients.id, id));
  docs.forEach((d) => removeFile(d.p));
  photos.forEach((d) => d.p && removeFile(d.p));
  await audit(user, "client.delete", "client", id);
  revalidatePath("/", "layout");
  redirect("/clients");
}
