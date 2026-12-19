"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants } from "@/db/schema";
import { requireClient } from "@/lib/auth";
import { audit, notifyStaffWith } from "@/lib/audit";
import { isDate, isEmail, isUniqueViolation, t, tn } from "@/lib/forms";
import { randomCode } from "@/lib/utils";
import type { FormState } from "@/components/form";

/** Clients can add an applicant profile (themselves or a family member) under their own account. */
export async function saveMyApplicant(fd: FormData): Promise<FormState> {
  const user = await requireClient();
  const fullName = t(fd, "fullName", 150);
  if (fullName.length < 2) return { error: "Full name is required." };
  const dates: Record<string, string> = {};
  for (const [k, label] of [["dob", "Date of birth"], ["passportIssueDate", "Passport issue date"], ["passportExpiryDate", "Passport expiry date"]] as const) {
    const v = t(fd, k);
    if (v && !isDate(v)) return { error: `${label} is not a valid date.` };
    dates[k] = v;
  }
  if (dates.passportIssueDate && dates.passportExpiryDate && dates.passportExpiryDate <= dates.passportIssueDate) return { error: "Passport expiry must be after the issue date." };
  const email = t(fd, "email", 200).toLowerCase();
  if (email && !isEmail(email)) return { error: "Enter a valid email." };
  for (let i = 0; i < 6; i++) {
    try {
      const [a] = await db
        .insert(applicants)
        .values({
          code: randomCode("APL", 6), clientId: user.clientId, fullName, nationality: tn(fd, "nationality", 80), dob: dates.dob || null, gender: tn(fd, "gender", 20),
          passportNumber: tn(fd, "passportNumber", 40)?.toUpperCase() ?? null, passportIssueDate: dates.passportIssueDate || null, passportExpiryDate: dates.passportExpiryDate || null,
          phone: tn(fd, "phone", 40), email: email || null, currentAddress: tn(fd, "currentAddress", 400), createdBy: user.id,
        })
        .returning();
      await audit(user, "applicant.create", "applicant", a.id, { name: fullName, via: "portal" });
      await notifyStaffWith("applicants.manage", "Client added an applicant profile", `${user.name} added ${fullName}.`, `/applicants/${a.id}`);
      revalidatePath("/", "layout");
      return { ok: `Profile created (${a.code}).` };
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
    }
  }
  return { error: "Could not create profile. Please retry." };
}

export async function updateMyApplicant(fd: FormData): Promise<FormState> {
  const user = await requireClient();
  const id = t(fd, "id");
  const [a] = await db.select().from(applicants).where(eq(applicants.id, id)).limit(1);
  if (!a || a.clientId !== user.clientId) return { error: "Profile not found." };
  const email = t(fd, "email", 200).toLowerCase();
  if (email && !isEmail(email)) return { error: "Enter a valid email." };
  await db.update(applicants).set({ phone: tn(fd, "phone", 40), email: email || null, currentAddress: tn(fd, "currentAddress", 400), emergencyContact: tn(fd, "emergencyContact", 400), updatedAt: new Date() }).where(eq(applicants.id, id));
  await audit(user, "applicant.update", "applicant", id, { via: "portal" });
  revalidatePath("/", "layout");
  return { ok: "Contact details updated." };
}
