import Link from "next/link";
import { and, desc, eq, ilike, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { applicants, applications, documents } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { DOC_CATEGORIES, DOC_STATUSES } from "@/lib/constants";
import { str, type SP } from "@/lib/utils";
import { DocumentList, type DocRow } from "@/components/documents-ui";
import { Card, Field, PageHeader, Select, Stat } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Documentation · VisaMOTION365" };

export default async function DocumentsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireStaff("documents.view");
  const sp = await searchParams;
  const q = str(sp.q), status = str(sp.status), category = str(sp.category), filter = str(sp.filter);
  const like = `%${q}%`;
  const in90 = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  const rows = await db
    .select({ d: documents, applicantName: applicants.fullName, applicationCode: applications.code })
    .from(documents)
    .innerJoin(applicants, eq(applicants.id, documents.applicantId))
    .leftJoin(applications, eq(applications.id, documents.applicationId))
    .where(
      and(
        eq(documents.isLatest, true),
        q ? or(ilike(documents.title, like), ilike(applicants.fullName, like), ilike(applicants.code, like), ilike(applications.code, like), ilike(documents.fileName, like)) : undefined,
        status ? eq(documents.status, status) : undefined,
        category ? eq(documents.category, category) : undefined,
        filter === "attention" ? sql`${documents.status} in ('rejected','resubmission_required')` : undefined,
        filter === "review" ? sql`${documents.status} in ('uploaded','under_review')` : undefined,
        filter === "expiring" ? lte(documents.expiryDate, in90) : undefined,
      ),
    )
    .orderBy(desc(documents.createdAt))
    .limit(200);
  const [counts] = (await db.execute(sql`select
      count(*) filter (where status in ('uploaded','under_review'))::int as review,
      count(*) filter (where status in ('rejected','resubmission_required'))::int as attention,
      count(*) filter (where expiry_date is not null and expiry_date <= ${in90})::int as expiring,
      count(*) filter (where status = 'verified')::int as verified
    from documents where is_latest`)).rows as { review: number; attention: number; expiring: number; verified: number }[];
  const missing = (await db.execute(sql`select count(*)::int as n from applications a join document_requirements r on r.visa_category_id = a.visa_category_id and r.required
    where a.status <> 'completed' and not exists (select 1 from documents d where d.application_id = a.id and d.requirement_id = r.id and d.is_latest and d.status not in ('rejected','resubmission_required'))`)).rows[0] as { n: number };
  const docs: DocRow[] = rows.map((r) => ({ ...r.d, applicantName: r.applicantName, applicationCode: r.applicationCode }));
  return (
    <>
      <PageHeader title="Documentation Center" subtitle="Private vault — files are served only through authenticated, time-limited signed links." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Awaiting review" value={counts.review} href="/documents?filter=review" />
        <Stat label="Need resubmission" value={counts.attention} href="/documents?filter=attention" />
        <Stat label="Missing required" value={missing.n} hint="Across active applications" />
        <Stat label="Expiring ≤ 90d" value={counts.expiring} href="/documents?filter=expiring" />
        <Stat label="Verified" value={counts.verified} href="/documents?status=verified" />
      </div>
      <Card>
        <form className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_220px_auto]">
          <Field label="Search"><input name="q" defaultValue={q} placeholder="Title, applicant, ID, file…" className="input" /></Field>
          <Field label="Status"><Select name="status" defaultValue={status} placeholder="All statuses" options={DOC_STATUSES.filter((s) => s.key !== "required").map((s) => ({ value: s.key, label: s.label }))} /></Field>
          <Field label="Category"><Select name="category" defaultValue={category} placeholder="All categories" options={DOC_CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
          <div className="flex items-end gap-2"><button className="btn btn-primary">Filter</button><Link className="btn" href="/documents">Reset</Link></div>
        </form>
        <DocumentList docs={docs} user={user} showApplicant empty="No documents match these filters." />
      </Card>
    </>
  );
}
