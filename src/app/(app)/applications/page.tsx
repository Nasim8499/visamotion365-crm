import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { PURPOSES, STATUSES } from "@/lib/constants";
import { countryOptions, listApplications, staffOptions } from "@/lib/queries";
import { str, type SP } from "@/lib/utils";
import { AppTable } from "@/components/lists";
import { Card, Field, PageHeader, Select } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Visa Applications · VisaMOTION365" };

export default async function ApplicationsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireStaff("applications.view");
  const sp = await searchParams;
  const [rows, countries, staff] = await Promise.all([listApplications(sp), countryOptions(), staffOptions()]);
  return (
    <>
      <PageHeader title="Visa Applications" subtitle={`${rows.length} application${rows.length === 1 ? "" : "s"} match your filters`} actions={can(user, "applications.manage") && <Link href="/applications/new" className="btn btn-primary"><Plus size={16} /> New application</Link>} />
      <Card>
        <form className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search" className="sm:col-span-2"><input name="q" defaultValue={str(sp.q)} placeholder="Applicant, ID, passport, phone, country, visa, status…" className="input" /></Field>
          <Field label="Country"><Select name="country" defaultValue={str(sp.country)} placeholder="All countries" options={countries.map((c) => ({ value: c.id, label: `${c.flag} ${c.name}` }))} /></Field>
          <Field label="Status"><Select name="status" defaultValue={str(sp.status)} placeholder="All statuses" options={STATUSES.map((s) => ({ value: s.key, label: s.label }))} /></Field>
          <Field label="Visa purpose"><Select name="purpose" defaultValue={str(sp.purpose)} placeholder="All purposes" options={PURPOSES.map((p) => ({ value: p.key, label: p.label }))} /></Field>
          <Field label="Assigned agent"><Select name="agent" defaultValue={str(sp.agent)} placeholder="All agents" options={[{ value: "none", label: "Unassigned" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} /></Field>
          <Field label="Created from"><input type="date" name="from" defaultValue={str(sp.from)} className="input" /></Field>
          <Field label="Created to"><input type="date" name="to" defaultValue={str(sp.to)} className="input" /></Field>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
            <button className="btn btn-primary">Apply filters</button>
            <Link href="/applications" className="btn">Reset</Link>
          </div>
        </form>
        <AppTable rows={rows} />
      </Card>
    </>
  );
}
