import Link from "next/link";
import { sql } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { db } from "@/db";
import { applications, countries } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { accentFor, purposeIcon } from "@/lib/constants";
import { createCountry } from "@/app/actions/catalog";
import { Form, Submit } from "@/components/form";
import { Badge, Card, Field, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Country Directory · VisaMOTION365" };

export default async function CountriesPage() {
  const user = await requireStaff();
  const rows = await db
    .select({
      c: countries,
      active: sql<number>`(select count(*)::int from ${applications} where ${applications.countryId} = ${countries.id} and ${applications.status} <> 'completed')`,
      total: sql<number>`(select count(*)::int from ${applications} where ${applications.countryId} = ${countries.id})`,
      applicants: sql<number>`(select count(distinct ${applications.applicantId})::int from ${applications} where ${applications.countryId} = ${countries.id})`,
      purposes: sql<string[]>`coalesce((select array_agg(distinct vc.purpose) from visa_categories vc where vc.country_id = ${countries.id} and vc.active), '{}')`,
    })
    .from(countries)
    .orderBy(countries.sortOrder, countries.name);
  return (
    <>
      <PageHeader title="Country Directory" subtitle="A dedicated workspace for every destination. Visa categories are configured per country." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ c, active, total, applicants, purposes }) => {
          const [a, b] = accentFor(c.code);
          return (
            <Link key={c.id} href={`/countries/${c.code}`} className="card card-hover relative block overflow-hidden">
              <div className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} />
              <div className="relative">
                <div className="flex items-start justify-between">
                  <span className="text-5xl leading-none drop-shadow-sm">{c.flag}</span>
                  {!c.active && <Badge tone="red">Inactive</Badge>}
                </div>
                <h2 className="mt-3 text-lg font-semibold tracking-tight">{c.name}</h2>
                <p className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">{c.overview}</p>
                <div className="mt-3 flex gap-1.5 text-lg" title="Available visa purposes">{purposes.length ? purposes.map((p) => <span key={p}>{purposeIcon(p)}</span>) : <span className="text-xs text-slate-400">No visa categories configured</span>}</div>
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/70 pt-3 text-center">
                  <div><p className="text-xl font-semibold">{active}</p><p className="text-[0.65rem] uppercase tracking-wide text-slate-500">Active</p></div>
                  <div><p className="text-xl font-semibold">{total}</p><p className="text-[0.65rem] uppercase tracking-wide text-slate-500">Total</p></div>
                  <div><p className="text-xl font-semibold">{applicants}</p><p className="text-[0.65rem] uppercase tracking-wide text-slate-500">Applicants</p></div>
                </div>
                <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">Open workspace <ExternalLink size={12} /></p>
              </div>
            </Link>
          );
        })}
      </div>
      {can(user, "catalog.manage") && (
        <Card className="mt-6 max-w-2xl">
          <h2 className="mb-3 font-semibold">Add a destination country</h2>
          <Form action={createCountry} className="grid gap-3 sm:grid-cols-[120px_1fr_auto] sm:items-end">
            <Field label="ISO code"><input name="code" required maxLength={2} placeholder="AE" className="input uppercase" /></Field>
            <Field label="Country name"><input name="name" required className="input" placeholder="United Arab Emirates" /></Field>
            <Submit>Add</Submit>
          </Form>
        </Card>
      )}
    </>
  );
}
