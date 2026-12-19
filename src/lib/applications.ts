import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { applicationStatusHistory, applications, staffAssignments, visaCategories } from "@/db/schema";
import { audit } from "@/lib/audit";
import { isUniqueViolation } from "@/lib/forms";
import { randomCode } from "@/lib/utils";

export async function createApplicationRecord(
  user: { id: string; name: string } | null,
  p: { applicantId: string; countryId: string; visaCategoryId: string; assignedToId?: string | null; referenceNumber?: string | null; notes?: string | null; note?: string },
) {
  const [cat] = await db
    .select()
    .from(visaCategories)
    .where(and(eq(visaCategories.id, p.visaCategoryId), eq(visaCategories.countryId, p.countryId), eq(visaCategories.active, true)))
    .limit(1);
  if (!cat) throw new Error("That visa category is not available for the selected country.");
  const year = new Date().getFullYear();
  for (let i = 0; i < 6; i++) {
    try {
      const [app] = await db
        .insert(applications)
        .values({
          code: randomCode(`VM-${year}`, 5),
          applicantId: p.applicantId,
          countryId: p.countryId,
          visaCategoryId: p.visaCategoryId,
          assignedToId: p.assignedToId ?? null,
          referenceNumber: p.referenceNumber ?? null,
          notes: p.notes ?? null,
          govFee: cat.govFee,
          agencyFee: cat.agencyFee,
          currency: cat.currency,
          createdBy: user?.id ?? null,
        })
        .returning();
      await db.insert(applicationStatusHistory).values({
        applicationId: app.id,
        toStatus: "new_lead",
        note: p.note ?? "Application record created",
        changedBy: user?.id ?? null,
      });
      if (p.assignedToId) await db.insert(staffAssignments).values({ applicationId: app.id, staffId: p.assignedToId, assignedBy: user?.id ?? null });
      await audit(user, "application.create", "application", app.id, { code: app.code });
      return app;
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
    }
  }
  throw new Error("Could not generate a unique application ID. Please retry.");
}
