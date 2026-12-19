"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants, applicationStatusHistory, applications, staffAssignments, users } from "@/db/schema";
import { requireClient, requireStaff } from "@/lib/auth";
import { audit, getSetting, notify, notifyClientUsers, notifyStaffWith } from "@/lib/audit";
import { createApplicationRecord } from "@/lib/applications";
import { applicantFor } from "@/lib/access";
import { EVIDENCE_STATUSES, OUTCOMES, STATUSES, SUBMITTED_STATUSES, statusLabel } from "@/lib/constants";
import { isUuid, money, t, tn } from "@/lib/forms";
import type { FormState } from "@/components/form";

export async function createApplication(fd: FormData): Promise<FormState> {
  const user = await requireStaff("applications.manage");
  const applicantId = t(fd, "applicantId");
  const countryId = t(fd, "countryId");
  const visaCategoryId = t(fd, "visaCategoryId");
  const assigned = t(fd, "assignedToId");
  if (!isUuid(applicantId)) return { error: "Select an applicant." };
  if (!isUuid(countryId) || !isUuid(visaCategoryId)) return { error: "Select a country and visa category." };
  const [a] = await db.select().from(applicants).where(eq(applicants.id, applicantId)).limit(1);
  if (!a) return { error: "Applicant not found." };
  let appId: string;
  try {
    const app = await createApplicationRecord(user, {
      applicantId, countryId, visaCategoryId,
      assignedToId: isUuid(assigned) ? assigned : a.assignedAgentId,
      referenceNumber: tn(fd, "referenceNumber", 60),
      notes: tn(fd, "notes", 2000),
    });
    appId = app.id;
    if (app.assignedToId && app.assignedToId !== user.id) await notify([app.assignedToId], "Application assigned to you", `${app.code} for ${a.fullName}`, `/applications/${app.id}`);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not create application." };
  }
  revalidatePath("/", "layout");
  redirect(`/applications/${appId}`);
}

/**
 * Status changes are always manual. Milestones such as submission/decision require the staff member
 * to record evidence (e.g. portal receipt number), and outcomes are never inferred automatically.
 */
export async function updateStatus(fd: FormData): Promise<FormState> {
  const user = await requireStaff("applications.status");
  const id = t(fd, "applicationId");
  const status = t(fd, "status");
  const note = t(fd, "note", 1500);
  const evidence = t(fd, "evidence", 500);
  const outcome = t(fd, "outcome");
  if (!isUuid(id)) return { error: "Invalid application." };
  if (!STATUSES.some((s) => s.key === status)) return { error: "Choose a valid status." };
  const [app] = await db.select().from(applications).where(eq(applications.id, id)).limit(1);
  if (!app) return { error: "Application not found." };
  if (app.status === status) return { error: "The application is already in that status." };
  if (note.length < 3) return { error: "Add a short note explaining this status change." };
  if (EVIDENCE_STATUSES.includes(status) && evidence.length < 3) return { error: `Evidence is required for "${statusLabel(status)}" (e.g. official receipt / reference number / decision letter). Statuses are never marked automatically.` };
  let finalOutcome: string | null = app.outcome;
  if (status === "decision_received" || status === "completed") {
    if (outcome && !OUTCOMES.some((o) => o.key === outcome)) return { error: "Invalid outcome." };
    if (outcome) finalOutcome = outcome;
    if (status === "decision_received" && !finalOutcome) return { error: "Record the decision outcome stated in the official decision." };
  }
  if (!["decision_received", "completed"].includes(status) && finalOutcome && statusIndexOf(status) < statusIndexOf("decision_received")) finalOutcome = null;
  const now = new Date();
  await db
    .update(applications)
    .set({
      status,
      outcome: finalOutcome,
      updatedAt: now,
      submittedAt: app.submittedAt ?? (SUBMITTED_STATUSES.includes(status) ? now : null),
      decisionAt: status === "decision_received" ? now : app.decisionAt,
    })
    .where(eq(applications.id, id));
  await db.insert(applicationStatusHistory).values({ applicationId: id, fromStatus: app.status, toStatus: status, note, evidence: evidence || null, outcome: finalOutcome, changedBy: user.id });
  await audit(user, "application.status", "application", id, { from: app.status, to: status, outcome: finalOutcome });
  if (await getSetting("notify.status_change", true)) {
    const [ap] = await db.select().from(applicants).where(eq(applicants.id, app.applicantId)).limit(1);
    await notifyClientUsers(ap?.clientId, "Application status updated", `${app.code} is now: ${statusLabel(status)}`, `/portal/applications/${id}`);
    if (app.assignedToId && app.assignedToId !== user.id) await notify([app.assignedToId], "Application status updated", `${app.code} → ${statusLabel(status)} by ${user.name}`, `/applications/${id}`);
  }
  revalidatePath("/", "layout");
  return { ok: `Status updated to ${statusLabel(status)}.` };
}

function statusIndexOf(k: string) {
  return STATUSES.findIndex((s) => s.key === k);
}

export async function assignApplication(fd: FormData): Promise<FormState> {
  const user = await requireStaff("applications.assign");
  const id = t(fd, "applicationId");
  const staffId = t(fd, "staffId");
  if (!isUuid(id)) return { error: "Invalid application." };
  const [app] = await db.select().from(applications).where(eq(applications.id, id)).limit(1);
  if (!app) return { error: "Application not found." };
  if (staffId && !isUuid(staffId)) return { error: "Invalid staff member." };
  if (staffId) {
    const [s] = await db.select().from(users).where(eq(users.id, staffId)).limit(1);
    if (!s || s.role === "client" || !s.active) return { error: "Choose an active staff member." };
  }
  await db.update(applications).set({ assignedToId: staffId || null, updatedAt: new Date() }).where(eq(applications.id, id));
  if (staffId) {
    await db.insert(staffAssignments).values({ applicationId: id, staffId, assignedBy: user.id });
    if (staffId !== user.id) await notify([staffId], "Application assigned to you", `${app.code} was assigned to you by ${user.name}.`, `/applications/${id}`);
  }
  await audit(user, "application.assign", "application", id, { staffId: staffId || null });
  revalidatePath("/", "layout");
  return { ok: staffId ? "Application assigned." : "Application unassigned." };
}

export async function updateApplication(fd: FormData): Promise<FormState> {
  const user = await requireStaff("applications.manage");
  const id = t(fd, "applicationId");
  if (!isUuid(id)) return { error: "Invalid application." };
  const gov = money(t(fd, "govFee"));
  const agency = money(t(fd, "agencyFee"));
  if (gov === undefined || agency === undefined) return { error: "Fees must be valid non-negative numbers." };
  await db
    .update(applications)
    .set({ referenceNumber: tn(fd, "referenceNumber", 60), govFee: gov, agencyFee: agency, currency: t(fd, "currency", 5).toUpperCase() || "USD", notes: tn(fd, "notes", 2000), updatedAt: new Date() })
    .where(eq(applications.id, id));
  await audit(user, "application.update", "application", id);
  revalidatePath("/", "layout");
  return { ok: "Application details saved." };
}

export async function deleteApplication(fd: FormData) {
  const user = await requireStaff("applications.manage");
  if (!["super_admin", "admin"].includes(user.role)) redirect("/forbidden");
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  await db.delete(applications).where(eq(applications.id, id));
  await audit(user, "application.delete", "application", id);
  revalidatePath("/", "layout");
  redirect("/applications");
}

/** Client portal: request a visa service. Creates a "New Lead" application — nothing is submitted anywhere. */
export async function requestService(fd: FormData): Promise<FormState> {
  const user = await requireClient();
  const applicantId = t(fd, "applicantId");
  const countryId = t(fd, "countryId");
  const visaCategoryId = t(fd, "visaCategoryId");
  const a = await applicantFor(user, applicantId);
  if (!a) return { error: "Select one of your applicant profiles. Add a profile first if you have none." };
  if (!isUuid(countryId) || !isUuid(visaCategoryId)) return { error: "Choose a country and visa service." };
  let appId: string;
  try {
    const app = await createApplicationRecord(user, { applicantId: a.id, countryId, visaCategoryId, assignedToId: a.assignedAgentId, notes: tn(fd, "notes", 1000), note: "Service requested by client via portal" });
    appId = app.id;
    if (a.assignedAgentId) await notify([a.assignedAgentId], "New service request", `${user.name} requested a service for ${a.fullName} (${app.code}).`, `/applications/${app.id}`);
    else await notifyStaffWith("applications.manage", "New service request", `${user.name} requested a service for ${a.fullName} (${app.code}).`, `/applications/${app.id}`);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not submit your request." };
  }
  revalidatePath("/", "layout");
  redirect(`/portal/applications/${appId}`);
}

export async function sendAgentMessage(fd: FormData): Promise<FormState> {
  const user = await requireClient();
  const id = t(fd, "applicationId");
  const message = t(fd, "message", 1500);
  if (message.length < 3) return { error: "Write a message first." };
  if (!isUuid(id)) return { error: "Invalid application." };
  const [app] = await db.select().from(applications).where(eq(applications.id, id)).limit(1);
  if (!app || !(await applicantFor(user, app.applicantId))) return { error: "Application not found." };
  const title = `Message from ${user.name} about ${app.code}`;
  if (app.assignedToId) await notify([app.assignedToId], title, message, `/applications/${id}`);
  else await notifyStaffWith("applications.manage", title, message, `/applications/${id}`);
  await audit(user, "client.message", "application", id);
  return { ok: "Message sent to your agent." };
}

