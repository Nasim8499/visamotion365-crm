"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { applicants, applications, documentRequirements, documents } from "@/db/schema";
import { can, requireUser } from "@/lib/auth";
import { audit, getSetting, notify, notifyClientUsers, notifyStaffWith } from "@/lib/audit";
import { applicantFor } from "@/lib/access";
import { DOC_CATEGORIES, REVIEW_ACTIONS } from "@/lib/constants";
import { isDate, isUuid, t, tn } from "@/lib/forms";
import { removeFile, saveFile } from "@/lib/storage";
import type { FormState } from "@/components/form";

export async function uploadDocument(fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const applicantId = t(fd, "applicantId");
  const applicationId = t(fd, "applicationId");
  const requirementId = t(fd, "requirementId");
  const applicant = await applicantFor(user, applicantId);
  if (!applicant) return { error: "Applicant not found or access denied." };
  if (user.role !== "client" && !can(user, "documents.upload")) return { error: "You do not have permission to upload documents." };

  let appRow: typeof applications.$inferSelect | undefined;
  if (applicationId) {
    if (!isUuid(applicationId)) return { error: "Invalid application." };
    [appRow] = await db.select().from(applications).where(and(eq(applications.id, applicationId), eq(applications.applicantId, applicant.id))).limit(1);
    if (!appRow) return { error: "That application does not belong to this applicant." };
  }
  let req: typeof documentRequirements.$inferSelect | undefined;
  if (requirementId) {
    if (!isUuid(requirementId) || !appRow) return { error: "Invalid checklist item." };
    [req] = await db.select().from(documentRequirements).where(and(eq(documentRequirements.id, requirementId), eq(documentRequirements.visaCategoryId, appRow.visaCategoryId))).limit(1);
    if (!req) return { error: "Checklist item does not belong to this application." };
  }
  const category = req?.category ?? t(fd, "category");
  if (!(DOC_CATEGORIES as readonly string[]).includes(category)) return { error: "Choose a document category." };
  const title = (req?.name ?? t(fd, "title", 150)) || category;
  const expiry = t(fd, "expiryDate");
  if (expiry && !isDate(expiry)) return { error: "Expiry date is not valid." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };

  let saved;
  try {
    saved = await saveFile(applicant.id, file);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Upload failed." };
  }

  // Versioning: same checklist item (or same category+title) on the same application => new version.
  const siblings = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.applicantId, applicant.id),
        eq(documents.isLatest, true),
        eq(documents.category, category),
        req ? eq(documents.requirementId, req.id) : eq(documents.title, title),
      ),
    );
  const prev = siblings.find((d) => (d.applicationId ?? "") === (appRow?.id ?? ""));
  if (prev) await db.update(documents).set({ isLatest: false }).where(eq(documents.id, prev.id));
  const [doc] = await db
    .insert(documents)
    .values({
      applicantId: applicant.id,
      applicationId: appRow?.id ?? null,
      requirementId: req?.id ?? null,
      groupId: prev?.groupId ?? randomUUID(),
      version: (prev?.version ?? 0) + 1,
      isLatest: true,
      category,
      title,
      status: "uploaded",
      expiryDate: expiry || null,
      ...saved,
      uploadedBy: user.id,
    })
    .returning();
  await audit(user, "document.upload", "document", doc.id, { title, applicantId: applicant.id, version: doc.version });

  if (user.role === "client" && (await getSetting("notify.client_upload", true))) {
    const link = appRow ? `/applications/${appRow.id}` : `/applicants/${applicant.id}`;
    const msg = `${user.name} uploaded "${title}" for ${applicant.fullName}.`;
    if (appRow?.assignedToId) await notify([appRow.assignedToId], "Client uploaded a document", msg, link);
    await notifyStaffWith("documents.verify", "Document awaiting review", msg, link, appRow?.assignedToId ?? undefined);
  }
  revalidatePath("/", "layout");
  return { ok: prev ? `Uploaded as version ${doc.version}.` : "Document uploaded." };
}

export async function reviewDocument(fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role === "client" || !can(user, "documents.verify")) return { error: "You do not have permission to review documents." };
  const id = t(fd, "documentId");
  const status = t(fd, "status");
  const note = tn(fd, "note", 800);
  if (!isUuid(id)) return { error: "Invalid document." };
  if (!REVIEW_ACTIONS.some((s) => s.key === status)) return { error: "Choose a review result." };
  if (["rejected", "resubmission_required"].includes(status) && !note) return { error: "Add a reason so the client knows what to fix." };
  const [d] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!d) return { error: "Document not found." };
  await db.update(documents).set({ status, reviewNote: note, reviewedBy: user.id, reviewedAt: new Date() }).where(eq(documents.id, id));
  await audit(user, "document.review", "document", id, { status, title: d.title });
  const [a] = await db.select().from(applicants).where(eq(applicants.id, d.applicantId)).limit(1);
  if (["verified", "rejected", "resubmission_required"].includes(status)) {
    await notifyClientUsers(a?.clientId, `Document ${status === "verified" ? "verified" : status === "rejected" ? "rejected" : "needs resubmission"}`, `${d.title}${note ? ` — ${note}` : ""}`, d.applicationId ? `/portal/applications/${d.applicationId}` : "/portal");
  }
  revalidatePath("/", "layout");
  return { ok: "Review saved." };
}

export async function deleteDocument(fd: FormData) {
  const user = await requireUser();
  if (user.role === "client" || !can(user, "documents.verify")) return;
  const id = t(fd, "documentId");
  if (!isUuid(id)) return;
  const [d] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!d) return;
  await db.delete(documents).where(eq(documents.id, id));
  removeFile(d.storagePath);
  // Promote the previous version if the latest was removed.
  if (d.isLatest) {
    const rest = await db.select().from(documents).where(eq(documents.groupId, d.groupId));
    const top = rest.sort((a, b) => b.version - a.version)[0];
    if (top) await db.update(documents).set({ isLatest: true }).where(eq(documents.id, top.id));
  }
  await audit(user, "document.delete", "document", id, { title: d.title });
  revalidatePath("/", "layout");
}
