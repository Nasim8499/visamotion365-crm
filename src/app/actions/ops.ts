"use server";

import { revalidatePath } from "next/cache";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { appointments, applicants, applications, documents, internalNotes, notifications, roles, tasks, users } from "@/db/schema";
import { ALL_PERMISSIONS, APPOINTMENT_TYPES, ROLES } from "@/lib/constants";
import { hashPassword, requireStaff, requireUser } from "@/lib/auth";
import { audit, notify, notifyClientUsers, setSetting } from "@/lib/audit";
import { isDate, isEmail, isUniqueViolation, isUuid, t, tn } from "@/lib/forms";
import type { FormState } from "@/components/form";

/* ---------------- Internal notes ---------------- */
export async function addNote(fd: FormData): Promise<FormState> {
  const user = await requireStaff("notes.manage");
  const applicantId = t(fd, "applicantId");
  const applicationId = t(fd, "applicationId");
  const body = t(fd, "body", 3000);
  if (!isUuid(applicantId)) return { error: "Invalid applicant." };
  if (body.length < 2) return { error: "Write a note first." };
  await db.insert(internalNotes).values({ applicantId, applicationId: isUuid(applicationId) ? applicationId : null, authorId: user.id, body });
  await audit(user, "note.add", "applicant", applicantId);
  revalidatePath("/", "layout");
  return { ok: "Note added." };
}

export async function deleteNote(fd: FormData) {
  const user = await requireStaff("notes.manage");
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  const [n] = await db.select().from(internalNotes).where(eq(internalNotes.id, id)).limit(1);
  if (!n) return;
  if (n.authorId !== user.id && !["super_admin", "admin"].includes(user.role)) return;
  await db.delete(internalNotes).where(eq(internalNotes.id, id));
  await audit(user, "note.delete", "note", id);
  revalidatePath("/", "layout");
}

/* ---------------- Appointments ---------------- */
export async function saveAppointment(fd: FormData): Promise<FormState> {
  const user = await requireStaff("appointments.manage");
  const applicantId = t(fd, "applicantId");
  const applicationId = t(fd, "applicationId");
  const title = t(fd, "title", 150);
  const when = t(fd, "scheduledAt");
  const type = t(fd, "type");
  const staffId = t(fd, "staffId");
  if (!isUuid(applicantId)) return { error: "Select an applicant." };
  if (title.length < 2) return { error: "Give the appointment a title." };
  const d = new Date(when);
  if (!when || isNaN(d.getTime())) return { error: "Choose a valid date and time." };
  if (!APPOINTMENT_TYPES.includes(type)) return { error: "Choose an appointment type." };
  const [a] = await db.select().from(applicants).where(eq(applicants.id, applicantId)).limit(1);
  if (!a) return { error: "Applicant not found." };
  const [ap] = await db
    .insert(appointments)
    .values({ applicantId, applicationId: isUuid(applicationId) ? applicationId : null, title, type, location: tn(fd, "location", 200), scheduledAt: d, staffId: isUuid(staffId) ? staffId : user.id, notes: tn(fd, "notes", 1000), createdBy: user.id })
    .returning();
  await audit(user, "appointment.create", "appointment", ap.id, { title, when: d.toISOString() });
  await notifyClientUsers(a.clientId, "New appointment scheduled", `${title} — ${d.toUTCString()}`, "/portal");
  if (isUuid(staffId) && staffId !== user.id) await notify([staffId], "Appointment scheduled", `${title} with ${a.fullName}`, "/appointments");
  revalidatePath("/", "layout");
  return { ok: "Appointment scheduled." };
}

export async function setAppointmentStatus(fd: FormData) {
  const user = await requireStaff("appointments.manage");
  const id = t(fd, "id");
  const status = t(fd, "status");
  if (!isUuid(id) || !["scheduled", "completed", "cancelled"].includes(status)) return;
  await db.update(appointments).set({ status }).where(eq(appointments.id, id));
  await audit(user, `appointment.${status}`, "appointment", id);
  revalidatePath("/", "layout");
}

export async function deleteAppointment(fd: FormData) {
  const user = await requireStaff("appointments.manage");
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  await db.delete(appointments).where(eq(appointments.id, id));
  await audit(user, "appointment.delete", "appointment", id);
  revalidatePath("/", "layout");
}

/* ---------------- Tasks ---------------- */
export async function saveTask(fd: FormData): Promise<FormState> {
  const user = await requireStaff();
  const title = t(fd, "title", 200);
  const due = t(fd, "dueDate");
  const assignee = t(fd, "assignedToId");
  const applicationId = t(fd, "applicationId");
  if (title.length < 2) return { error: "Task title is required." };
  if (due && !isDate(due)) return { error: "Invalid due date." };
  const assignedToId = isUuid(assignee) ? assignee : user.id;
  const [row] = await db.insert(tasks).values({ title, description: tn(fd, "description", 500), dueDate: due || null, assignedToId, applicationId: isUuid(applicationId) ? applicationId : null, createdBy: user.id }).returning();
  await audit(user, "task.create", "task", row.id, { title });
  if (assignedToId !== user.id) await notify([assignedToId], "New task assigned", title, "/dashboard");
  revalidatePath("/", "layout");
  return { ok: "Task created." };
}

export async function toggleTask(fd: FormData) {
  const user = await requireStaff();
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  const [task] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  if (!task) return;
  const done = task.status !== "done";
  await db.update(tasks).set({ status: done ? "done" : "pending", completedAt: done ? new Date() : null }).where(eq(tasks.id, id));
  await audit(user, done ? "task.complete" : "task.reopen", "task", id, { title: task.title });
  revalidatePath("/", "layout");
}

/* ---------------- Notifications ---------------- */
export async function markNotificationRead(fd: FormData) {
  const user = await requireUser();
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  await db.update(notifications).set({ read: true }).where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));
  revalidatePath("/", "layout");
}
export async function markAllRead() {
  const user = await requireUser();
  await db.update(notifications).set({ read: true }).where(eq(notifications.userId, user.id));
  revalidatePath("/", "layout");
}

/* ---------------- Staff ---------------- */
export async function saveStaff(fd: FormData): Promise<FormState> {
  const user = await requireStaff("staff.manage");
  const name = t(fd, "name", 120);
  const email = t(fd, "email", 200).toLowerCase();
  const role = t(fd, "role");
  const password = String(fd.get("password") ?? "");
  if (name.length < 2) return { error: "Name is required." };
  if (!isEmail(email)) return { error: "Enter a valid email." };
  if (!ROLES.some((r) => r.key === role) || role === "client") return { error: "Choose a staff role." };
  if (role === "super_admin" && user.role !== "super_admin") return { error: "Only a Super Admin can create another Super Admin." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  try {
    const [u] = await db.insert(users).values({ name, email, role, phone: tn(fd, "phone", 40), passwordHash: hashPassword(password) }).returning();
    await audit(user, "staff.create", "user", u.id, { role, email });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "A user with this email already exists." };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Staff account created. Share the temporary password securely." };
}

export async function updateStaff(fd: FormData): Promise<FormState> {
  const user = await requireStaff("staff.manage");
  const id = t(fd, "id");
  const role = t(fd, "role");
  const password = String(fd.get("password") ?? "");
  if (!isUuid(id)) return { error: "Invalid user." };
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target || target.role === "client") return { error: "Staff member not found." };
  if ((target.role === "super_admin" || role === "super_admin") && user.role !== "super_admin") return { error: "Only a Super Admin can change Super Admin accounts." };
  if (!ROLES.some((r) => r.key === role) || role === "client") return { error: "Choose a staff role." };
  const active = fd.get("active") === "on";
  if (id === user.id && (!active || role !== user.role)) return { error: "You cannot change your own role or deactivate yourself." };
  if (password && password.length < 8) return { error: "New password must be at least 8 characters." };
  await db.update(users).set({ role, active, name: t(fd, "name", 120) || target.name, phone: tn(fd, "phone", 40), ...(password ? { passwordHash: hashPassword(password) } : {}) }).where(eq(users.id, id));
  await audit(user, "staff.update", "user", id, { role, active, passwordReset: !!password });
  revalidatePath("/", "layout");
  return { ok: "Staff member updated." };
}

/* ---------------- Admin: settings & permissions ---------------- */
export async function savePermissions(fd: FormData): Promise<FormState> {
  const user = await requireStaff();
  if (user.role !== "super_admin") return { error: "Only a Super Admin can edit role permissions." };
  for (const r of ROLES) {
    if (r.key === "super_admin" || r.key === "client") continue;
    const perms = ALL_PERMISSIONS.filter((p) => fd.get(`${r.key}:${p}`) === "on");
    await db.update(roles).set({ permissions: perms }).where(eq(roles.key, r.key));
  }
  await audit(user, "roles.update_permissions", "role");
  revalidatePath("/", "layout");
  return { ok: "Role permissions updated." };
}

export async function saveNotificationSettings(fd: FormData): Promise<FormState> {
  const user = await requireStaff("settings.manage");
  for (const k of ["notify.client_upload", "notify.status_change", "notify.appointment"]) await setSetting(k, fd.get(k) === "on");
  await audit(user, "settings.notifications", "settings");
  revalidatePath("/", "layout");
  return { ok: "Notification settings saved." };
}

export async function saveAgencySettings(fd: FormData): Promise<FormState> {
  const user = await requireStaff("settings.manage");
  await setSetting("agency.name", t(fd, "name", 120) || "VisaMOTION365");
  await setSetting("agency.email", t(fd, "email", 200));
  await setSetting("agency.phone", t(fd, "phone", 40));
  await audit(user, "settings.agency", "settings");
  revalidatePath("/", "layout");
  return { ok: "Agency details saved." };
}

/** Creates notifications for documents and passports expiring within 90 days (deduplicated per day). */
export async function runExpiryCheck(): Promise<FormState> {
  const user = await requireStaff("settings.manage");
  const limit = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  const docs = await db
    .select({ id: documents.id, title: documents.title, expiry: documents.expiryDate, applicant: applicants.fullName, appId: documents.applicationId, agent: applications.assignedToId, applicantId: applicants.id })
    .from(documents)
    .innerJoin(applicants, eq(applicants.id, documents.applicantId))
    .leftJoin(applications, eq(applications.id, documents.applicationId))
    .where(and(eq(documents.isLatest, true), lte(documents.expiryDate, limit), gte(documents.expiryDate, sql`current_date`)));
  const staffRows = await db.select({ id: users.id }).from(users).where(and(eq(users.active, true), sql`${users.role} in ('super_admin','admin','doc_officer')`));
  let created = 0;
  for (const d of docs) {
    const title = `Document expiring: ${d.title}`;
    const targets = [...staffRows.map((s) => s.id), d.agent].filter((x): x is string => !!x);
    for (const uid of new Set(targets)) {
      const exists = await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.userId, uid), eq(notifications.title, title), sql`${notifications.body} like ${"%" + d.applicant + "%"}`, sql`${notifications.createdAt} > now() - interval '7 days'`)).limit(1);
      if (!exists.length) {
        await notify([uid], title, `${d.applicant} — expires ${d.expiry}`, `/applicants/${d.applicantId}`);
        created++;
      }
    }
  }
  await audit(user, "system.expiry_check", "document", undefined, { scanned: docs.length, notifications: created });
  revalidatePath("/", "layout");
  return { ok: `Scanned ${docs.length} expiring document(s); ${created} notification(s) created.` };
}

