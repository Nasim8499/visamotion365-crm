import Link from "next/link";
import { desc, ilike, or, eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants, applications, clients } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { appBase, appConditions } from "@/lib/queries";
import { str, type SP } from "@/lib/utils";
import { AppTable, ApplicantTable } from "@/components/lists";
import { Card, Empty, PageHeader, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search · VisaMOTION365" };

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const q = str(sp.q);
  const like = `%${q}%`;
  const [apps, people, cl] = q
    ? await Promise.all([
        can(user, "applications.view") ? appBase().where(appConditions({ q })).orderBy(desc(applications.createdAt)).limit(25) : Promise.resolve([]),
        can(user, "applicants.view")
          ? db.select({ a: applicants, clientName: clients.name }).from(applicants).innerJoin(clients, eq(clients.id, applicants.clientId)).where(or(ilike(applicants.fullName, like), ilike(applicants.code, like), ilike(applicants.passportNumber, like), ilike(applicants.phone, like), ilike(applicants.email, like), ilike(applicants.nationality, like))).orderBy(desc(applicants.createdAt)).limit(25)
          : Promise.resolve([]),
        can(user, "clients.view") ? db.select().from(clients).where(or(ilike(clients.name, like), ilike(clients.email, like), ilike(clients.phone, like), ilike(clients.code, like))).limit(15) : Promise.resolve([]),
      ])
    : [[], [], []];
  return (
    <>
      <PageHeader title="Search" subtitle={q ? `Results for “${q}”` : "Search by applicant name or ID, passport, phone, country, visa purpose, application ID or status."} />
      <Card className="mb-5">
        <form className="flex gap-2"><input name="q" defaultValue={q} autoFocus className="input" placeholder="e.g. Australia, VM-2026-…, +60…, Document Collection" /><button className="btn btn-primary">Search</button></form>
      </Card>
      {q && (
        <div className="space-y-5">
          <Card><SectionTitle>Applicants ({people.length})</SectionTitle><ApplicantTable rows={people.map((p) => ({ ...p.a, clientName: p.clientName }))} /></Card>
          <Card><SectionTitle>Applications ({apps.length})</SectionTitle><AppTable rows={apps} /></Card>
          <Card>
            <SectionTitle>Clients ({cl.length})</SectionTitle>
            {cl.length === 0 ? <Empty title="No clients matched" /> : <ul className="divide-y divide-indigo-50 text-sm">{cl.map((c) => <li key={c.id} className="py-2"><Link href={`/clients/${c.id}`} className="font-semibold text-indigo-700 hover:underline">{c.name}</Link> <span className="text-slate-400">· {c.code} · {c.email}</span></li>)}</ul>}
          </Card>
        </div>
      )}
    </>
  );
}
