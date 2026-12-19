import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants, applications, auditLogs, clients, countries, documents, users, visaCategories } from "@/db/schema";
import { can, getUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { csvEscape, maskPassport } from "@/lib/utils";

export const dynamic = "force-dynamic";

function csv(headers: string[], rows: unknown[][]) {
  return [headers.join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join("\n");
}

export async function GET(_req: Request, ctx: { params: Promise<{ type: string }> }) {
  const { type } = await ctx.params;
  const user = await getUser();
  if (!user || user.role === "client") return new Response("Unauthorized", { status: 401 });
  if (!can(user, type === "audit" ? "audit.view" : "reports.view")) return new Response("Forbidden", { status: 403 });
  let body = "";
  if (type === "applications") {
    const rows = await db
      .select({ a: applications, name: applicants.fullName, aid: applicants.code, country: countries.name, visa: visaCategories.name, purpose: visaCategories.purpose, agent: users.name })
      .from(applications)
      .innerJoin(applicants, eq(applicants.id, applications.applicantId))
      .innerJoin(countries, eq(countries.id, applications.countryId))
      .innerJoin(visaCategories, eq(visaCategories.id, applications.visaCategoryId))
      .leftJoin(users, eq(users.id, applications.assignedToId))
      .orderBy(desc(applications.createdAt));
    body = csv(["Application ID", "Reference", "Applicant", "Applicant ID", "Country", "Visa category", "Purpose", "Status", "Outcome", "Agent", "Gov fee", "Agency fee", "Currency", "Created", "Submitted"],
      rows.map((r) => [r.a.code, r.a.referenceNumber, r.name, r.aid, r.country, r.visa, r.purpose, r.a.status, r.a.outcome, r.agent, r.a.govFee, r.a.agencyFee, r.a.currency, r.a.createdAt.toISOString(), r.a.submittedAt?.toISOString()]));
  } else if (type === "applicants") {
    const rows = await db.select({ a: applicants, client: clients.name }).from(applicants).innerJoin(clients, eq(clients.id, applicants.clientId)).orderBy(desc(applicants.createdAt));
    body = csv(["Applicant ID", "Name", "Client", "Nationality", "DOB", "Gender", "Passport (masked)", "Passport expiry", "Phone", "Email", "Created"],
      rows.map((r) => [r.a.code, r.a.fullName, r.client, r.a.nationality, r.a.dob, r.a.gender, maskPassport(r.a.passportNumber), r.a.passportExpiryDate, r.a.phone, r.a.email, r.a.createdAt.toISOString()]));
  } else if (type === "documents") {
    if (!can(user, "documents.view")) return new Response("Forbidden", { status: 403 });
    const rows = await db.select({ d: documents, name: applicants.fullName, app: applications.code }).from(documents).innerJoin(applicants, eq(applicants.id, documents.applicantId)).leftJoin(applications, eq(applications.id, documents.applicationId)).orderBy(desc(documents.createdAt));
    body = csv(["Applicant", "Application", "Category", "Title", "Version", "Latest", "Status", "Expiry", "File", "Size", "Uploaded"],
      rows.map((r) => [r.name, r.app, r.d.category, r.d.title, r.d.version, r.d.isLatest, r.d.status, r.d.expiryDate, r.d.fileName, r.d.size, r.d.createdAt.toISOString()]));
  } else if (type === "audit") {
    const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(5000);
    body = csv(["Time", "User", "Action", "Entity", "Entity ID", "IP", "Details"], rows.map((r) => [r.createdAt.toISOString(), r.userName, r.action, r.entity, r.entityId, r.ip, r.details ? JSON.stringify(r.details) : ""]));
  } else return new Response("Unknown export", { status: 404 });
  await audit(user, "report.export", "report", type);
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="visamotion365-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
