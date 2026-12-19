import { asc } from "drizzle-orm";
import { db } from "@/db";
import { applicants } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { categoryOptions, countryOptions, staffOptions } from "@/lib/queries";
import { str, type SP } from "@/lib/utils";
import { createApplication } from "@/app/actions/applications";
import { VisaPicker } from "@/components/client-bits";
import { Form, Submit } from "@/components/form";
import { Card, Field, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "New application · VisaMOTION365" };

export default async function NewApplication({ searchParams }: { searchParams: SP }) {
  await requireStaff("applications.manage");
  const sp = await searchParams;
  const [list, countries, categories, staff] = await Promise.all([
    db.select({ id: applicants.id, name: applicants.fullName, code: applicants.code }).from(applicants).orderBy(asc(applicants.fullName)).limit(1000),
    countryOptions(), categoryOptions(), staffOptions(),
  ]);
  return (
    <>
      <PageHeader title="New visa application" subtitle="One applicant can hold many applications — each with its own ID, documents and status." back={{ href: "/applications", label: "Applications" }} />
      <Card className="max-w-3xl">
        <Form action={createApplication}>
          <Field label="Applicant *">
            <select name="applicantId" required defaultValue={str(sp.applicantId)} className="input">
              <option value="">Select applicant…</option>
              {list.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.code}</option>)}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2"><VisaPicker countries={countries} categories={categories} required /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Assigned agent (defaults to applicant's agent)">
              <select name="assignedToId" className="input" defaultValue=""><option value="">Use applicant default</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            </Field>
            <Field label="Application reference number (optional)"><input name="referenceNumber" className="input" /></Field>
          </div>
          <Field label="Notes"><textarea name="notes" className="input" /></Field>
          <p className="text-xs text-slate-500">The application starts as “New Lead”. Fees are copied from the visa category and can be edited afterwards.</p>
          <Submit>Create application</Submit>
        </Form>
      </Card>
    </>
  );
}
