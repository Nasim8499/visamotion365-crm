import { sql } from "drizzle-orm";
import { Download } from "lucide-react";
import { db } from "@/db";
import { can, requireStaff } from "@/lib/auth";
import { docStatusLabel, purposeLabel, statusLabel } from "@/lib/constants";
import { PageHeader, Card, SectionTitle, Empty } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports & Analytics · VisaMOTION365" };

function Bars({ rows, empty }: { rows: { label: string; n: number }[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length || rows.every((r) => r.n === 0)) return <Empty title={empty ?? "No data yet"} />;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center gap-3 text-sm">
          <span className="w-44 shrink-0 truncate text-slate-700">{r.label}</span>
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200/60"><span className="block h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500" style={{ width: `${(r.n / max) * 100}%` }} /></span>
          <span className="w-8 text-right tabular-nums">{r.n}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function ReportsPage() {
  const user = await requireStaff("reports.view");
  const q = async <T,>(s: ReturnType<typeof sql>) => (await db.execute(s)).rows as T[];
  const [byCountry, byStatus, byPurpose, byAgent, monthly, byDoc, outcomes] = await Promise.all([
    q<{ label: string; n: number }>(sql`select c.flag || ' ' || c.name as label, count(a.id)::int as n from countries c left join applications a on a.country_id = c.id group by c.id order by c.sort_order, c.name`),
    q<{ k: string; n: number }>(sql`select status as k, count(*)::int as n from applications group by status`),
    q<{ k: string; n: number }>(sql`select vc.purpose as k, count(*)::int as n from applications a join visa_categories vc on vc.id = a.visa_category_id group by vc.purpose`),
    q<{ label: string; n: number }>(sql`select coalesce(u.name, 'Unassigned') as label, count(*)::int as n from applications a left join users u on u.id = a.assigned_to_id where a.status <> 'completed' group by u.name order by n desc`),
    q<{ label: string; n: number }>(sql`select to_char(m, 'Mon YYYY') as label, (select count(*)::int from applications a where date_trunc('month', a.created_at) = m) as n from generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') m order by m`),
    q<{ k: string; n: number }>(sql`select status as k, count(*)::int as n from documents where is_latest group by status`),
    q<{ k: string; n: number }>(sql`select coalesce(outcome, 'pending') as k, count(*)::int as n from applications where status in ('decision_received','completed') group by outcome`),
  ]);
  const exports = [
    { type: "applications", label: "Applications", perm: "reports.view" },
    { type: "applicants", label: "Applicants (passports masked)", perm: "reports.view" },
    { type: "documents", label: "Documents register", perm: "reports.view" },
    { type: "audit", label: "Audit log", perm: "audit.view" },
  ].filter((e) => can(user, e.perm));
  return (
    <>
      <PageHeader title="Reports & Analytics" subtitle="Live figures calculated directly from your records." />
      <Card className="mb-5">
        <SectionTitle>Export data (CSV)</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {exports.map((e) => <a key={e.type} href={`/api/export/${e.type}`} className="btn"><Download size={15} /> {e.label}</a>)}
        </div>
        <p className="mt-2 text-xs text-slate-400">Exports are recorded in the audit log.</p>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><SectionTitle>Applications by country</SectionTitle><Bars rows={byCountry} /></Card>
        <Card><SectionTitle>New applications — last 6 months</SectionTitle><Bars rows={monthly} /></Card>
        <Card><SectionTitle>By processing status</SectionTitle><Bars rows={byStatus.map((r) => ({ label: statusLabel(r.k), n: r.n }))} empty="No applications yet" /></Card>
        <Card><SectionTitle>By visa purpose</SectionTitle><Bars rows={byPurpose.map((r) => ({ label: purposeLabel(r.k), n: r.n }))} empty="No applications yet" /></Card>
        <Card><SectionTitle>Active workload by agent</SectionTitle><Bars rows={byAgent} empty="No active applications" /></Card>
        <Card><SectionTitle>Documents by status</SectionTitle><Bars rows={byDoc.map((r) => ({ label: docStatusLabel(r.k), n: r.n }))} empty="No documents uploaded" /></Card>
        <Card><SectionTitle>Recorded decisions</SectionTitle><Bars rows={outcomes.map((r) => ({ label: r.k === "approved" ? "Approved" : r.k === "rejected" ? "Refused" : r.k === "withdrawn" ? "Withdrawn" : "Outcome not yet recorded", n: r.n }))} empty="No decisions recorded" /></Card>
      </div>
    </>
  );
}
