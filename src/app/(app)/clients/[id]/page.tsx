import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { applicants, applications, clients, users } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { appBase } from "@/lib/queries";
import { fmtDate, type Params } from "@/lib/utils";
import { deleteClient, saveClientLogin, toggleClientLogin } from "@/app/actions/clients";
import { ClientForm } from "@/components/entity-forms";
import { ApplicantTable } from "@/components/lists";
import { AppTable } from "@/components/lists";
import { ConfirmButton, Form, Submit } from "@/components/form";
import { Badge, Card, Field, Info, PageHeader, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ClientDetail({ params }: { params: Params<"id"> }) {
  const user = await requireStaff("clients.view");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [c] = await db.select().from(clients).where(eq(clients.id, id)).limit(1);
  if (!c) notFound();
  const manage = can(user, "clients.manage");
  const [apps, login, people] = await Promise.all([
    db.select({ a: applicants, agentName: users.name }).from(applicants).leftJoin(users, eq(users.id, applicants.assignedAgentId)).where(eq(applicants.clientId, id)).orderBy(desc(applicants.createdAt)),
    db.select().from(users).where(eq(users.clientId, id)).limit(1),
    appBase().where(eq(applicants.clientId, id)).orderBy(desc(applications.createdAt)).limit(100),
  ]);
  const account = login[0];
  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={<>{c.code} · added {fmtDate(c.createdAt)}</>}
        back={{ href: "/clients", label: "Clients" }}
        actions={can(user, "applicants.manage") && <Link href={`/applicants/new?clientId=${c.id}`} className="btn btn-primary"><Plus size={16} /> Add applicant</Link>}
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle>Client details</SectionTitle>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Info label="Email">{c.email}</Info>
            <Info label="Phone">{c.phone}</Info>
            <Info label="Company">{c.company}</Info>
            <Info label="Address">{c.address}</Info>
            <div className="sm:col-span-2"><Info label="Notes">{c.notes}</Info></div>
          </dl>
          {manage && (
            <details className="mt-5">
              <summary className="btn btn-sm inline-flex">Edit client</summary>
              <div className="mt-4"><ClientForm client={c} /></div>
            </details>
          )}
        </Card>
        <Card>
          <SectionTitle>Client portal access</SectionTitle>
          {account ? (
            <div className="mb-4 space-y-2 text-sm">
              <p><b>{account.email}</b></p>
              <p>{account.active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Disabled</Badge>} <span className="text-xs text-slate-400">Last login {account.lastLoginAt ? fmtDate(account.lastLoginAt) : "never"}</span></p>
              {manage && (
                <form action={toggleClientLogin}>
                  <input type="hidden" name="userId" value={account.id} />
                  <button className="btn btn-sm">{account.active ? "Disable login" : "Enable login"}</button>
                </form>
              )}
            </div>
          ) : (
            <p className="mb-4 text-sm text-slate-500">This client cannot sign in yet.</p>
          )}
          {manage && (
            <Form action={saveClientLogin} resetOnSuccess>
              <input type="hidden" name="clientId" value={c.id} />
              <Field label="Login email"><input name="email" type="email" required defaultValue={account?.email ?? c.email ?? ""} className="input" /></Field>
              <Field label={account ? "New password" : "Temporary password"}><input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
              <Submit>{account ? "Reset password" : "Create login"}</Submit>
            </Form>
          )}
        </Card>
      </div>

      <Card className="mt-5">
        <SectionTitle>Applicants ({apps.length})</SectionTitle>
        <ApplicantTable rows={apps.map((r) => ({ ...r.a, clientName: c.name, agentName: r.agentName }))} />
      </Card>
      <Card className="mt-5">
        <SectionTitle>Applications ({people.length})</SectionTitle>
        <AppTable rows={people} />
      </Card>

      {manage && (
        <Card className="mt-5 border-red-100">
          <SectionTitle>Danger zone</SectionTitle>
          <p className="mb-3 text-sm text-slate-500">Deleting a client permanently removes their portal login, applicants, applications and stored documents.</p>
          <form action={deleteClient}>
            <input type="hidden" name="id" value={c.id} />
            <ConfirmButton message="Permanently delete this client and ALL related applicants, applications and documents?">Delete client</ConfirmButton>
          </form>
        </Card>
      )}
    </>
  );
}

