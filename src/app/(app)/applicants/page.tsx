import Link from "next/link";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { applicants, clients, users } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { countryOptions, staffOptions } from "@/lib/queries";
import { isUuid } from "@/lib/forms";
import { str, type SP } from "@/lib/utils";
import { ApplicantTable } from "@/components/lists";
import { Card, PageHeader, Select } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Applicants · VisaMOTION365" };

export default async function ApplicantsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireStaff("applicants.view");
  const sp = await searchParams;
  const q = str(sp.q), country = str(sp.country), agent = str(sp.agent);
  const like = `%${q}%`;
  const [rows, countries, staff] = await Promise.all([
    db
      .select({ a: applicants, clientName: clients.name, agentName: users.name })
      .from(applicants)
      .innerJoin(clients, eq(clients.id, applicants.clientId))
      .leftJoin(users, eq(users.id, applicants.assignedAgentId))
      .where(
        and(
          q ? or(ilike(applicants.fullName, like), ilike(applicants.code, like), ilike(applicants.passportNumber, like), ilike(applicants.phone, like), ilike(applicants.email, like), ilike(applicants.nationality, like)) : undefined,
          isUuid(country) ? sql`exists (select 1 from applications ap where ap.applicant_id = ${applicants.id} and ap.country_id = ${country})` : undefined,
          agent === "none" ? sql`${applicants.assignedAgentId} is null` : isUuid(agent) ? eq(applicants.assignedAgentId, agent) : undefined,
        ),
      )
      .orderBy(desc(applicants.createdAt))
      .limit(300),
    countryOptions(),
    staffOptions(),
  ]);
  return (
    <>
      <PageHeader title="Applicants" subtitle={`${rows.length} profile${rows.length === 1 ? "" : "s"} · passport numbers are masked`} actions={can(user, "applicants.manage") && <Link href="/applicants/new" className="btn btn-primary"><Plus size={16} /> New applicant</Link>} />
      <Card>
        <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px_200px_auto]">
          <input name="q" defaultValue={q} placeholder="Search name, ID, passport, phone, email…" className="input" />
          <Select name="country" defaultValue={country} placeholder="All countries" options={countries.map((c) => ({ value: c.id, label: `${c.flag} ${c.name}` }))} />
          <Select name="agent" defaultValue={agent} placeholder="All agents" options={[{ value: "none", label: "Unassigned" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} />
          <button className="btn btn-primary">Filter</button>
        </form>
        <ApplicantTable rows={rows.map((r) => ({ ...r.a, clientName: r.clientName, agentName: r.agentName }))} />
      </Card>
    </>
  );
}
