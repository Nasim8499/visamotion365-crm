import { eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants } from "@/db/schema";
import { requireClient } from "@/lib/auth";
import { accentFor, purposeIcon } from "@/lib/constants";
import { categoryOptions, countryOptions } from "@/lib/queries";
import { requestService } from "@/app/actions/applications";
import { VisaPicker } from "@/components/client-bits";
import { Form, Submit } from "@/components/form";
import { Card, Empty, Field, PageHeader, SectionTitle } from "@/components/ui";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Visa services · VisaMOTION365" };

export default async function ServicesPage() {
  const user = await requireClient();
  const [people, countries, cats] = await Promise.all([db.select().from(applicants).where(eq(applicants.clientId, user.clientId)), countryOptions(), categoryOptions()]);
  return (
    <>
      <PageHeader title="Visa services" subtitle="Browse destinations and request a service. Your agency will review your request — nothing is submitted to any government without your approval." />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {countries.map((c) => {
          const [a, b] = accentFor(c.code);
          const list = cats.filter((x) => x.countryId === c.id);
          return (
            <div key={c.id} className="card relative overflow-hidden">
              <div className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} />
              <div className="relative">
                <span className="text-4xl">{c.flag}</span>
                <h3 className="mt-2 font-semibold">{c.name}</h3>
                <ul className="mt-2 space-y-1 text-xs text-slate-600">
                  {list.length === 0 ? <li className="text-slate-400">No services available</li> : list.map((x) => <li key={x.id}>{purposeIcon(x.purpose)} {x.name}</li>)}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
      <Card className="max-w-2xl">
        <SectionTitle>Request a service</SectionTitle>
        {people.length === 0 ? (
          <Empty title="Add an applicant profile first" text="Create a profile for yourself or a family member, then request a visa service." action={<Link href="/portal/profile" className="btn btn-primary btn-sm">Add profile</Link>} />
        ) : (
          <Form action={requestService}>
            <Field label="Who is applying?"><select name="applicantId" required className="input" defaultValue="">{<option value="" disabled>Select applicant…</option>}{people.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}</select></Field>
            <div className="grid gap-4 sm:grid-cols-2"><VisaPicker countries={countries} categories={cats} required /></div>
            <Field label="Anything we should know? (optional)"><textarea name="notes" className="input" /></Field>
            <Submit>Send request</Submit>
          </Form>
        )}
      </Card>
    </>
  );
}
