import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { ROLES, STAFF_ROLES, roleLabel } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import { saveStaff, updateStaff } from "@/app/actions/ops";
import { Form, Submit } from "@/components/form";
import { Avatar, Badge, Card, Field, PageHeader, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff & Agents · VisaMOTION365" };

export default async function StaffPage() {
  const user = await requireStaff("staff.view");
  const manage = can(user, "staff.manage");
  const rows = await db
    .select({
      u: users,
      assigned: sql<number>`(select count(*)::int from applications a where a.assigned_to_id = ${users.id} and a.status <> 'completed')`,
      completed: sql<number>`(select count(*)::int from applications a where a.assigned_to_id = ${users.id} and a.status = 'completed')`,
      pending: sql<number>`(select count(*)::int from tasks t where t.assigned_to_id = ${users.id} and t.status = 'pending')`,
      done: sql<number>`(select count(*)::int from tasks t where t.assigned_to_id = ${users.id} and t.status = 'done')`,
      actions: sql<number>`(select count(*)::int from audit_logs l where l.user_id = ${users.id} and l.created_at > now() - interval '30 days')`,
    })
    .from(users)
    .where(sql`${users.role} <> 'client'`)
    .orderBy(users.name);
  const maxLoad = Math.max(1, ...rows.map((r) => r.assigned + r.pending));
  return (
    <>
      <PageHeader title="Staff & Agents" subtitle="Roles, workload and activity across your team." />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {rows.map(({ u, assigned, completed, pending, done, actions }) => (
            <Card key={u.id}>
              <div className="flex flex-wrap items-center gap-4">
                <Avatar name={u.name} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{u.name} {!u.active && <Badge tone="red">Inactive</Badge>}</p>
                  <p className="text-xs text-slate-500">{u.email}{u.phone ? ` · ${u.phone}` : ""} · joined {fmtDate(u.createdAt)}</p>
                  <div className="mt-1"><Badge tone="violet">{roleLabel(u.role)}</Badge></div>
                </div>
                <div className="grid grid-cols-4 gap-4 text-center text-xs text-slate-500">
                  <div><p className="text-lg font-semibold text-slate-900">{assigned}</p>Active apps</div>
                  <div><p className="text-lg font-semibold text-slate-900">{pending}</p>Open tasks</div>
                  <div><p className="text-lg font-semibold text-slate-900">{completed + done}</p>Completed</div>
                  <div><p className="text-lg font-semibold text-slate-900">{actions}</p>Actions 30d</div>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200/60"><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500" style={{ width: `${((assigned + pending) / maxLoad) * 100}%` }} /></div>
              <p className="mt-1 text-[0.68rem] text-slate-400">Relative workload</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/applications?agent=${u.id}`} className="btn btn-sm">Assigned applications</Link>
                {can(user, "audit.view") && <Link href={`/admin?tab=audit&user=${u.id}`} className="btn btn-sm">Activity log</Link>}
              </div>
              {manage && (u.role !== "super_admin" || user.role === "super_admin") && (
                <details className="mt-3">
                  <summary className="btn btn-sm inline-flex">Manage account</summary>
                  <Form action={updateStaff} className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="id" value={u.id} />
                    <Field label="Name"><input name="name" defaultValue={u.name} className="input" /></Field>
                    <Field label="Phone"><input name="phone" defaultValue={u.phone ?? ""} className="input" /></Field>
                    <Field label="Role"><select name="role" defaultValue={u.role} className="input">{STAFF_ROLES.filter((r) => r.key !== "super_admin" || user.role === "super_admin").map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></Field>
                    <Field label="Reset password (optional)"><input name="password" type="password" minLength={8} autoComplete="new-password" className="input" /></Field>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={u.active} /> Account active</label>
                    <Submit>Save</Submit>
                  </Form>
                </details>
              )}
            </Card>
          ))}
        </div>
        <div className="space-y-5">
          {manage && (
            <Card className="h-fit">
              <SectionTitle>Add staff member</SectionTitle>
              <Form action={saveStaff} resetOnSuccess>
                <Field label="Full name"><input name="name" required className="input" /></Field>
                <Field label="Email"><input name="email" type="email" required className="input" /></Field>
                <Field label="Phone"><input name="phone" className="input" /></Field>
                <Field label="Role"><select name="role" className="input" defaultValue="consultant">{STAFF_ROLES.filter((r) => r.key !== "super_admin" || user.role === "super_admin").map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></Field>
                <Field label="Temporary password" hint="Min. 8 characters"><input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
                <Submit>Create account</Submit>
              </Form>
            </Card>
          )}
          <Card>
            <SectionTitle>Roles</SectionTitle>
            <ul className="space-y-2.5 text-sm">
              {ROLES.map((r) => <li key={r.key}><b>{r.label}</b><p className="text-xs text-slate-500">{r.description}</p></li>)}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
