import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { STATUSES } from "@/lib/constants";
import { countryOptions, listApplications, staffOptions } from "@/lib/queries";
import { fmtDate, str, type SP } from "@/lib/utils";
import { Card, CountryBadge, Field, PageHeader, PurposeBadge, Select } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Application Tracking · VisaMOTION365" };

export default async function TrackingPage({ searchParams }: { searchParams: SP }) {
  await requireStaff("applications.view");
  const sp = await searchParams;
  const [rows, countries, staff] = await Promise.all([listApplications({ ...sp, status: "" }, [], 500), countryOptions(), staffOptions()]);
  return (
    <>
      <PageHeader title="Application Tracking" subtitle="Pipeline view of every application by processing stage. Open a card to update its status." />
      <Card className="mb-5">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_220px_220px_auto]">
          <Field label="Search"><input name="q" defaultValue={str(sp.q)} className="input" placeholder="Applicant, ID, country…" /></Field>
          <Field label="Country"><Select name="country" defaultValue={str(sp.country)} placeholder="All countries" options={countries.map((c) => ({ value: c.id, label: `${c.flag} ${c.name}` }))} /></Field>
          <Field label="Agent"><Select name="agent" defaultValue={str(sp.agent)} placeholder="All agents" options={[{ value: "none", label: "Unassigned" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} /></Field>
          <div className="flex items-end gap-2"><button className="btn btn-primary">Filter</button><Link href="/tracking" className="btn">Reset</Link></div>
        </form>
      </Card>
      <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-4 lg:mx-0 lg:px-0">
        {STATUSES.map((s) => {
          const col = rows.filter((r) => r.status === s.key);
          return (
            <div key={s.key} className="glass w-72 shrink-0 rounded-3xl p-3">
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="text-sm font-semibold">{s.label}</h3>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700">{col.length}</span>
              </div>
              <div className="space-y-2">
                {col.length === 0 && <p className="rounded-2xl border border-dashed border-indigo-100 py-6 text-center text-xs text-slate-400">No applications</p>}
                {col.map((r) => (
                  <Link key={r.id} href={`/applications/${r.id}`} className="card card-hover block !rounded-2xl !p-3">
                    <p className="text-sm font-semibold">{r.applicantName}</p>
                    <p className="text-[0.7rem] text-slate-400">{r.code}</p>
                    <div className="mt-2 flex flex-wrap gap-1"><CountryBadge flag={r.flag} name={r.countryName} /><PurposeBadge purpose={r.purpose} /></div>
                    <p className="mt-2 text-[0.7rem] text-slate-500">{r.assignedName ?? "Unassigned"} · updated {fmtDate(r.updatedAt)}</p>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
