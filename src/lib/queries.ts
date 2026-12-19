import { and, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { applicants, applications, countries, users, visaCategories } from "@/db/schema";
import { PURPOSES, STATUSES } from "@/lib/constants";
import { str } from "@/lib/utils";

export type AppRow = {
  id: string;
  code: string;
  status: string;
  outcome: string | null;
  referenceNumber: string | null;
  createdAt: Date;
  updatedAt: Date;
  submittedAt: Date | null;
  applicantId: string;
  applicantName: string;
  applicantCode: string;
  countryId: string;
  countryCode: string;
  countryName: string;
  flag: string;
  categoryName: string;
  purpose: string;
  assignedId: string | null;
  assignedName: string | null;
};

export function appBase() {
  return db
    .select({
      id: applications.id,
      code: applications.code,
      status: applications.status,
      outcome: applications.outcome,
      referenceNumber: applications.referenceNumber,
      createdAt: applications.createdAt,
      updatedAt: applications.updatedAt,
      submittedAt: applications.submittedAt,
      applicantId: applicants.id,
      applicantName: applicants.fullName,
      applicantCode: applicants.code,
      countryId: countries.id,
      countryCode: countries.code,
      countryName: countries.name,
      flag: countries.flag,
      categoryName: visaCategories.name,
      purpose: visaCategories.purpose,
      assignedId: applications.assignedToId,
      assignedName: users.name,
    })
    .from(applications)
    .innerJoin(applicants, eq(applicants.id, applications.applicantId))
    .innerJoin(countries, eq(countries.id, applications.countryId))
    .innerJoin(visaCategories, eq(visaCategories.id, applications.visaCategoryId))
    .leftJoin(users, eq(users.id, applications.assignedToId));
}

type Sp = Record<string, string | string[] | undefined>;

/** Builds WHERE conditions for the applications list from URL filters. */
export function appConditions(sp: Sp, extra: (SQL | undefined)[] = []): SQL | undefined {
  const conds: (SQL | undefined)[] = [...extra];
  const q = str(sp.q);
  if (q) {
    const like = `%${q}%`;
    const statusKeys = STATUSES.filter((s) => s.label.toLowerCase().includes(q.toLowerCase())).map((s) => s.key);
    const purposeKeys = PURPOSES.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())).map((p) => p.key);
    conds.push(
      or(
        ilike(applicants.fullName, like),
        ilike(applicants.code, like),
        ilike(applicants.passportNumber, like),
        ilike(applicants.phone, like),
        ilike(applications.code, like),
        ilike(applications.referenceNumber, like),
        ilike(countries.name, like),
        ilike(visaCategories.name, like),
        statusKeys.length ? inArray(applications.status, statusKeys) : undefined,
        purposeKeys.length ? inArray(visaCategories.purpose, purposeKeys) : undefined,
      ),
    );
  }
  if (str(sp.country)) conds.push(eq(countries.id, str(sp.country)));
  if (str(sp.status)) conds.push(eq(applications.status, str(sp.status)));
  if (str(sp.purpose)) conds.push(eq(visaCategories.purpose, str(sp.purpose)));
  if (str(sp.agent)) conds.push(str(sp.agent) === "none" ? sql`${applications.assignedToId} is null` : eq(applications.assignedToId, str(sp.agent)));
  if (str(sp.from)) conds.push(gte(applications.createdAt, new Date(str(sp.from) + "T00:00:00Z")));
  if (str(sp.to)) conds.push(lte(applications.createdAt, new Date(str(sp.to) + "T23:59:59Z")));
  const f = conds.filter((c): c is SQL => !!c);
  return f.length ? and(...f) : undefined;
}

export async function listApplications(sp: Sp, extra: (SQL | undefined)[] = [], limit = 200): Promise<AppRow[]> {
  return appBase().where(appConditions(sp, extra)).orderBy(desc(applications.createdAt)).limit(limit);
}

export async function staffOptions() {
  return db.select({ id: users.id, name: users.name, role: users.role }).from(users).where(and(eq(users.active, true), sql`${users.role} <> 'client'`)).orderBy(users.name);
}

export async function countryOptions() {
  return db.select().from(countries).where(eq(countries.active, true)).orderBy(countries.sortOrder, countries.name);
}

export async function categoryOptions() {
  return db
    .select({ id: visaCategories.id, countryId: visaCategories.countryId, name: visaCategories.name, purpose: visaCategories.purpose, govFee: visaCategories.govFee, agencyFee: visaCategories.agencyFee, currency: visaCategories.currency })
    .from(visaCategories)
    .where(eq(visaCategories.active, true))
    .orderBy(visaCategories.purpose, visaCategories.name);
}

/** Required checklist items that have no usable (non-rejected) latest upload. */
export async function missingRequirements(applicationId: string) {
  const r = await db.execute(sql`
    select r.id, r.name, r.category
    from applications a
    join document_requirements r on r.visa_category_id = a.visa_category_id and r.required
    where a.id = ${applicationId}
      and not exists (
        select 1 from documents d where d.application_id = a.id and d.requirement_id = r.id and d.is_latest
          and d.status not in ('rejected','resubmission_required'))
    order by r.sort_order`);
  return r.rows as { id: string; name: string; category: string }[];
}
