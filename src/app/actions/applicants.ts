"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants, clients, documents } from "@/db/schema";
import { can, getUser, requireStaff } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";
import { createApplicationRecord } from "@/lib/applications";
import { applicantFor } from "@/lib/access";
import { isDate, isEmail, isUniqueViolation, isUuid, t, tn } from "@/lib/forms";
import { removeFile, saveFile } from "@/lib/storage";
import { randomCode } from "@/lib/utils";
import type { FormState } from "@/components/form";

export async function saveApplicant(fd: FormData): Promise<FormState> {
  const user = await requireStaff("applicants.manage");
  const id = t(fd, "id");
  const clientId = t(fd, "clientId");
  const fullName = t(fd, "fullName", 150);
  if (!isUuid(clientId)) return { error: "Select the client this applicant belongs to." };
  if (fullName.length < 2) return { error: "Full name is required." };
  const dates: Record<string, string> = {};
  for (const [k, label] of [["dob", "Date of birth"], ["passportIssueDate", "Passport issue date"], ["passportExpiryDate", "Passport expiry date"]] as const) {
    const v = t(fd, k);
    if (v && !isDate(v)) return { error: `${label} is not a valid date.` };
    dates[k] = v;
  }
  if (dates.passportIssueDate && dates.passportExpiryDate && dates.passportExpiryDate <= dates.passportIssueDate) return { error: "Passport expiry must be after the issue date." };
  if (dates.dob && dates.dob > new Date().toISOString().slice(0, 10)) return { error: "Date of birth cannot be in the future." };
  const email = t(fd, "email", 200).toLowerCase();
  if (email && !isEmail(email)) return { error: "Enter a valid applicant email." };
  const assigned = t(fd, "assignedAgentId");
  const [client] = await db.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId)).limit(1);
  if (!client) return { error: "Selected client no longer exists." };

  const values = {
    clientId,
    fullName,
    nationality: tn(fd, "nationality", 80),
    dob: dates.dob || null,
    gender: tn(fd, "gender", 20),
    passportNumber: tn(fd, "passportNumber", 40)?.toUpperCase() ?? null,
    passportIssueDate: dates.passportIssueDate || null,
    passportExpiryDate: dates.passportExpiryDate || null,
    nidNumber: tn(fd, "nidNumber", 60),
    phone: tn(fd, "phone", 40),
    email: email || null,
    currentAddress: tn(fd, "currentAddress", 400),
    permanentAddress: tn(fd, "permanentAddress", 400),
    emergencyContact: tn(fd, "emergencyContact", 400),
    familyInfo: tn(fd, "familyInfo", 2000),
    travelHistory: tn(fd, "travelHistory", 3000),
    visaHistory: tn(fd, "visaHistory", 3000),
    assignedAgentId: isUuid(assigned) ? assigned : null,
    updatedAt: new Date(),
  };

  let photoPath: string | undefined;
  const photo = fd.get("photo");
  if (photo instanceof File && photo.size > 0) {
    try {
      photoPath = (await saveFile("photos", photo, true)).storagePath;
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Photo upload failed." };
    }
  }

  let applicantId = id;
  if (id) {
    if (!isUuid(id)) return { error: "Invalid applicant." };
    const [old] = await db.select().from(applicants).where(eq(applicants.id, id)).limit(1);
    if (!old) return { error: "Applicant not found." };
    await db.update(applicants).set({ ...values, ...(photoPath ? { photoPath } : {}) }).where(eq(applicants.id, id));
    if (photoPath && old.photoPath) removeFile(old.photoPath);
    await audit(user, "applicant.update", "applicant", id, { name: fullName });
  } else {
    let created: typeof applicants.$inferSelect | null = null;
    for (let i = 0; i < 6 && !created; i++) {
      try {
        [created] = await db.insert(applicants).values({ ...values, code: randomCode("APL", 6), photoPath: photoPath ?? null, createdBy: user.id }).returning();
      } catch (e) {
        if (!isUniqueViolation(e)) throw e;
      }
    }
    if (!created) return { error: "Could not generate a unique applicant ID. Please retry." };
    applicantId = created.id;
    await audit(user, "applicant.create", "applicant", created.id, { name: fullName, code: created.code });
    if (values.assignedAgentId && values.assignedAgentId !== user.id) await notify([values.assignedAgentId], "New applicant assigned", `${fullName} was assigned to you.`, `/applicants/${created.id}`);

    const countryId = t(fd, "countryId");
    const visaCategoryId = t(fd, "visaCategoryId");
    if (isUuid(countryId) && isUuid(visaCategoryId)) {
      try {
        await createApplicationRecord(user, { applicantId: created.id, countryId, visaCategoryId, assignedToId: values.assignedAgentId, referenceNumber: tn(fd, "referenceNumber", 60) });
      } catch (e) {
        return { error: e instanceof Error ? e.message : "Applicant saved but the application could not be created." };
      }
    }
  }
  revalidatePath("/", "layout");
  redirect(`/applicants/${applicantId}`);
}

export async function deleteApplicant(fd: FormData) {
  const user = await requireStaff("applicants.manage");
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  const docs = await db.select({ p: documents.storagePath }).from(documents).where(eq(documents.applicantId, id));
  const [a] = await db.select().from(applicants).where(eq(applicants.id, id)).limit(1);
  await db.delete(applicants).where(eq(applicants.id, id));
  docs.forEach((d) => removeFile(d.p));
  if (a?.photoPath) removeFile(a.photoPath);
  await audit(user, "applicant.delete", "applicant", id, { name: a?.fullName });
  revalidatePath("/", "layout");
  redirect("/applicants");
}

/** Reveal the unmasked passport number — permission-gated and always audit-logged. */
export async function revealPassport(applicantId: string): Promise<{ value?: string; error?: string }> {
  const user = await getUser();
  if (!user || user.role === "client" || !can(user, "passport.reveal")) return { error: "You do not have permission to view full passport numbers." };
  const a = await applicantFor(user, applicantId);
  if (!a) return { error: "Applicant not found." };
  await audit(user, "passport.reveal", "applicant", a.id, { name: a.fullName });
  return { value: a.passportNumber ?? "" };
}
