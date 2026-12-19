import { eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants, applications } from "@/db/schema";
import { can, type SessionUser } from "@/lib/auth";
import { isUuid } from "@/lib/forms";

/** Returns the applicant only if this user may see it (staff with permission, or the owning client). */
export async function applicantFor(user: SessionUser, id: string | null | undefined) {
  if (!isUuid(id)) return null;
  const [a] = await db.select().from(applicants).where(eq(applicants.id, id)).limit(1);
  if (!a) return null;
  if (user.role === "client") return a.clientId === user.clientId ? a : null;
  return can(user, "applicants.view") ? a : null;
}

export async function applicationFor(user: SessionUser, id: string | null | undefined) {
  if (!isUuid(id)) return null;
  const [a] = await db.select().from(applications).where(eq(applications.id, id)).limit(1);
  if (!a) return null;
  const owner = await applicantFor(user, a.applicantId);
  if (!owner) return null;
  if (user.role !== "client" && !can(user, "applications.view")) return null;
  return a;
}
