import Link from "next/link";
import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, roles, users } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { PERMISSIONS, ROLES } from "@/lib/constants";
import { getSetting } from "@/lib/audit";
import { isUuid } from "@/lib/forms";
import { fmtDateTime, str, type SP } from "@/lib/utils";
import { runExpiryCheck, saveNotificationSettings, savePermissions } from "@/app/actions/ops";
import { Form, Submit } from "@/components/form";
import { Badge, Card, Empty, Field, PageHeader, SectionTitle, Tabs } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin Control Center · VisaMOTION365" };

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "roles", label: "Roles & permissions" },
  { key: "audit", label: "Audit logs" },
  { key: "notifications", label: "Notification settings" },
];

export default async function AdminPage({ searchParams }: { searchParams: SP }) {
  const user = await requireStaff("audit.view");
  const sp = await searchParams;
  const tab = str(sp.tab) || "overview";

  return (
    <>
      <PageHeader title="Admin Control Center" subtitle="Governance, permissions, monitoring and configuration." />
      <Tabs tabs={TABS} active={tab} base="/admin" />
      {tab === "overview" && <Overview canSettings={can(user, "settings.manage")} />}
      {tab === "roles" && <RolesTab isSuper={user.role === "super_admin"} />}
      {tab === "audit" && <AuditTab sp={sp} />}
      {tab === "notifications" && <NotifTab allowed={can(user, "settings.manage")} />}
    </>
  );
}

async function Overview({ canSettings }: { canSettings: boolean }) {
  const [[u], [l], recent] = await Promise.all([
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(auditLogs),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(12),
  ]);
  const links = [
    { href: "/clients/new", t: "Create client" },
    { href: "/applicants/new", t: "Create applicant profile" },
    { href: "/applications/new", t: "New application" },
    { href: "/countries", t: "Manage countries, visa categories & checklists" },
    { href: "/staff", t: "Manage staff & assignments" },
    { href: "/documents", t: "Review & verify documents" },
    { href: "/reports", t: "Export reports" },
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card>
        <SectionTitle>Quick actions</SectionTitle>
        <ul className="space-y-2">{links.map((x) => <li key={x.href}><Link href={x.href} className="block rounded-2xl bg-white/70 px-4 py-2.5 text-sm font-medium text-indigo-700 transition hover:bg-white">{x.t} →</Link></li>)}</ul>
        <p className="mt-4 text-xs text-slate-500">{u.n} user accounts · {l.n} audit events recorded</p>
        {canSettings && (
          <Form action={runExpiryCheck} className="mt-4"><Submit className="btn btn-sm">Run document-expiry check</Submit></Form>
        )}
      </Card>
      <Card className="lg:col-span-2">
        <SectionTitle>Live activity monitor</SectionTitle>
        {recent.length === 0 ? <Empty title="No activity" /> : (
          <ul className="divide-y divide-indigo-50 text-sm">
            {recent.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2"><span><b>{r.userName}</b> · {r.action} <span className="text-slate-400">{r.entity}</span></span><span className="text-xs text-slate-400">{fmtDateTime(r.createdAt)}</span></li>)}
          </ul>
        )}
        <Link href="/admin?tab=audit" className="mt-3 inline-block text-xs font-semibold text-indigo-600 hover:underline">Full audit log →</Link>
      </Card>
    </div>
  );
}

async function RolesTab({ isSuper }: { isSuper: boolean }) {
  const rows = await db.select().from(roles);
  const editable = ROLES.filter((r) => r.key !== "super_admin" && r.key !== "client");
  const get = (k: string) => rows.find((r) => r.key === k)?.permissions ?? [];
  return (
    <Card>
      <SectionTitle>Permission matrix</SectionTitle>
      <p className="mb-4 text-sm text-slate-500">Super Admin always holds every permission. Clients can only access their own data through the portal. {isSuper ? "" : "Only a Super Admin can change this matrix."}</p>
      <Form action={savePermissions}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Permission</th><th className="text-center">Super Admin</th>{editable.map((r) => <th key={r.key} className="text-center">{r.label}</th>)}</tr></thead>
            <tbody>
              {PERMISSIONS.map((p) => (
                <tr key={p.key}>
                  <td>{p.label}<div className="font-mono text-[0.65rem] text-slate-400">{p.key}</div></td>
                  <td className="text-center"><input type="checkbox" checked disabled readOnly className="h-4 w-4" /></td>
                  {editable.map((r) => <td key={r.key} className="text-center"><input type="checkbox" name={`${r.key}:${p.key}`} defaultChecked={get(r.key).includes(p.key)} disabled={!isSuper} className="h-4 w-4 accent-indigo-600" /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isSuper && <Submit>Save permissions</Submit>}
      </Form>
    </Card>
  );
}

async function AuditTab({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const q = str(sp.q), uid = str(sp.user);
  const like = `%${q}%`;
  const [rows, staff] = await Promise.all([
    db.select().from(auditLogs).where(and(q ? or(ilike(auditLogs.action, like), ilike(auditLogs.userName, like), ilike(auditLogs.entity, like), ilike(auditLogs.entityId, like)) : undefined, isUuid(uid) ? eq(auditLogs.userId, uid) : undefined)).orderBy(desc(auditLogs.createdAt)).limit(200),
    db.select({ id: users.id, name: users.name }).from(users).orderBy(users.name),
  ]);
  return (
    <Card>
      <SectionTitle action={<a href="/api/export/audit" className="btn btn-sm">Export CSV</a>}>Audit logs</SectionTitle>
      <form className="mb-4 grid gap-3 sm:grid-cols-[1fr_240px_auto]">
        <input type="hidden" name="tab" value="audit" />
        <Field label="Search"><input name="q" defaultValue={q} placeholder="Action, user, entity…" className="input" /></Field>
        <Field label="User"><select name="user" defaultValue={uid} className="input"><option value="">All users</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <div className="flex items-end"><button className="btn btn-primary">Filter</button></div>
      </form>
      {rows.length === 0 ? <Empty title="No matching events" /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th><th>Details</th><th>IP</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(r.createdAt)}</td>
                  <td>{r.userName}</td>
                  <td><Badge tone={r.action.includes("delete") || r.action.includes("failed") ? "red" : r.action.includes("reveal") ? "amber" : "slate"}>{r.action}</Badge></td>
                  <td className="text-xs text-slate-500">{r.entity}<div className="font-mono text-[0.65rem]">{r.entityId?.slice(0, 13)}</div></td>
                  <td className="max-w-xs truncate font-mono text-[0.68rem] text-slate-500">{r.details ? JSON.stringify(r.details) : ""}</td>
                  <td className="text-xs text-slate-400">{r.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

async function NotifTab({ allowed }: { allowed: boolean }) {
  const [a, b, c] = await Promise.all([getSetting("notify.client_upload", true), getSetting("notify.status_change", true), getSetting("notify.appointment", true)]);
  return (
    <Card className="max-w-2xl">
      <SectionTitle>Notification configuration</SectionTitle>
      <Form action={saveNotificationSettings}>
        {[
          { k: "notify.client_upload", v: a, l: "Notify staff when a client uploads a document" },
          { k: "notify.status_change", v: b, l: "Notify clients and agents when an application status changes" },
          { k: "notify.appointment", v: c, l: "Notify clients when an appointment is scheduled" },
        ].map((x) => (
          <label key={x.k} className="inset flex items-center gap-3 p-4 text-sm font-medium"><input type="checkbox" name={x.k} defaultChecked={x.v} disabled={!allowed} className="h-5 w-5 accent-indigo-600" />{x.l}</label>
        ))}
        {allowed && <Submit>Save settings</Submit>}
      </Form>
    </Card>
  );
}
