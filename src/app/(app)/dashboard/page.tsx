import Link from "next/link";
import { and, asc, count, desc, eq, gte, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { Users, UserRound, FileStack, FileWarning, ScanSearch, Send, BadgeCheck, XCircle, Plus, CheckCircle2, Circle } from "lucide-react";
import { db } from "@/db";
import { applicants, appointments, applications, auditLogs, clients, countries, documents, tasks, users } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { REVIEW_STATUSES, SUBMITTED_STATUSES } from "@/lib/constants";
import { appBase } from "@/lib/queries";
import { daysUntil, fmtDate, fmtDateTime, timeAgo } from "@/lib/utils";
import { saveTask, toggleTask } from "@/app/actions/ops";
import { AppTable } from "@/components/lists";
import { Form, Submit } from "@/components/form";
import { Avatar, Badge, Card, Empty, PageHeader, SectionTitle, Stat } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard · VisaMOTION365" };

export default async function Dashboard() {
  const user = await requireStaff();
  const seeAll = can(user, "audit.view");
  const taskScope = can(user, "staff.manage") ? undefined : eq(tasks.assignedToId, user.id);
  const today = new Date().toISOString().slice(0, 10);
  const in90 = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

  const [
    [cl], [ap], [active], pending, [review], [submitted], [approved], [rejected], byCountry, recent, recentApplicants, upcoming, openTasks, activity, expiring, staffList,
  ] = await Promise.all([
    db.select({ n: count() }).from(clients),
    db.select({ n: count() }).from(applicants),
    db.select({ n: count() }).from(applications).where(sql`${applications.status} <> 'completed'`),
    db.execute(sql`
      select (
        (select count(*) from applications a join document_requirements r on r.visa_category_id = a.visa_category_id and r.required
          where a.status <> 'completed' and not exists (select 1 from documents d where d.application_id = a.id and d.requirement_id = r.id and d.is_latest and d.status not in ('rejected','resubmission_required')))
        + (select count(*) from documents d where d.is_latest and d.status in ('rejected','resubmission_required'))
      )::int as n`),
    db.select({ n: count() }).from(applications).where(inArray(applications.status, REVIEW_STATUSES)),
    db.select({ n: count() }).from(applications).where(inArray(applications.status, SUBMITTED_STATUSES)),
    db.select({ n: count() }).from(applications).where(eq(applications.outcome, "approved")),
    db.select({ n: count() }).from(applications).where(eq(applications.outcome, "rejected")),
    db
      .select({ id: countries.id, code: countries.code, name: countries.name, flag: countries.flag, n: sql<number>`count(${applications.id})::int` })
      .from(countries)
      .leftJoin(applications, eq(applications.countryId, countries.id))
      .where(eq(countries.active, true))
      .groupBy(countries.id)
      .orderBy(countries.sortOrder, countries.name),
    appBase().orderBy(desc(applications.createdAt)).limit(6),
    db.select().from(applicants).orderBy(desc(applicants.createdAt)).limit(5),
    db
      .select({ id: appointments.id, title: appointments.title, when: appointments.scheduledAt, type: appointments.type, who: applicants.fullName, whoId: applicants.id })
      .from(appointments)
      .innerJoin(applicants, eq(applicants.id, appointments.applicantId))
      .where(and(eq(appointments.status, "scheduled"), gte(appointments.scheduledAt, new Date())))
      .orderBy(asc(appointments.scheduledAt))
      .limit(5),
    db
      .select({ id: tasks.id, title: tasks.title, due: tasks.dueDate, appId: tasks.applicationId, assignee: users.name })
      .from(tasks)
      .leftJoin(users, eq(users.id, tasks.assignedToId))
      .where(and(eq(tasks.status, "pending"), taskScope))
      .orderBy(sql`${tasks.dueDate} asc nulls last`, desc(tasks.createdAt))
      .limit(6),
    db
      .select()
      .from(auditLogs)
      .where(seeAll ? undefined : eq(auditLogs.userId, user.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(8),
    db
      .select({ id: documents.id, title: documents.title, expiry: documents.expiryDate, who: applicants.fullName, whoId: applicants.id })
      .from(documents)
      .innerJoin(applicants, eq(applicants.id, documents.applicantId))
      .where(and(eq(documents.isLatest, true), isNotNull(documents.expiryDate), lte(documents.expiryDate, in90), gte(documents.expiryDate, today)))
      .orderBy(asc(documents.expiryDate))
      .limit(5),
    db.select({ id: users.id, name: users.name }).from(users).where(sql`${users.role} <> 'client'`),
  ]);
  const pendingDocs = Number((pending.rows[0] as { n: number }).n);
  const max = Math.max(1, ...byCountry.map((x) => x.n));
  const total = byCountry.reduce((s, x) => s + x.n, 0);

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        subtitle="Live overview of your agency — every figure comes straight from the database."
        actions={
          <>
            {can(user, "applicants.manage") && <Link href="/applicants/new" className="btn"><Plus size={16} /> Applicant</Link>}
            {can(user, "applications.manage") && <Link href="/applications/new" className="btn btn-primary"><Plus size={16} /> New application</Link>}
          </>
        }
      />

      <div className="rise grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <Stat label="Total clients" value={cl.n} icon={<Users size={16} />} href="/clients" />
        <Stat label="Total applicants" value={ap.n} icon={<UserRound size={16} />} href="/applicants" />
        <Stat label="Active applications" value={active.n} icon={<FileStack size={16} />} href="/applications" />
        <Stat label="Pending documents" value={pendingDocs} hint="Missing or needing resubmission" icon={<FileWarning size={16} />} href="/documents?filter=attention" />
        <Stat label="Under review" value={review.n} hint="Assessment · eligibility · verification" icon={<ScanSearch size={16} />} href="/applications" />
        <Stat label="Submitted" value={submitted.n} hint="Staff-confirmed submissions" icon={<Send size={16} />} href="/applications" />
        <Stat label="Approved" value={approved.n} hint="Outcome recorded by staff" icon={<BadgeCheck size={16} />} href="/applications" />
        <Stat label="Rejected" value={rejected.n} hint="Outcome recorded by staff" icon={<XCircle size={16} />} href="/applications" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle action={<Link href="/countries" className="text-xs font-semibold text-indigo-600 hover:underline">Country directory →</Link>}>Applications by country</SectionTitle>
          <div className="space-y-3">
            {byCountry.map((x) => (
              <Link key={x.id} href={`/countries/${x.code}`} className="group flex items-center gap-3">
                <span className="w-36 shrink-0 truncate text-sm font-medium">{x.flag} {x.name}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200/60">
                  <span className="block h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-700 group-hover:brightness-110" style={{ width: `${(x.n / max) * 100}%` }} />
                </span>
                <span className="w-16 shrink-0 text-right text-sm tabular-nums text-slate-600">{x.n} <span className="text-xs text-slate-400">({total ? Math.round((x.n / total) * 100) : 0}%)</span></span>
              </Link>
            ))}
          </div>
        </Card>

        <Card>
          <SectionTitle>Upcoming appointments</SectionTitle>
          {upcoming.length === 0 ? (
            <Empty title="Nothing scheduled" text="Appointments you schedule will appear here." action={<Link href="/appointments" className="btn btn-sm">Schedule</Link>} />
          ) : (
            <ul className="space-y-2.5">
              {upcoming.map((a) => (
                <li key={a.id} className="inset p-3">
                  <p className="text-sm font-semibold">{a.title}</p>
                  <p className="text-xs text-slate-500"><Link href={`/applicants/${a.whoId}`} className="hover:underline">{a.who}</Link> · {a.type}</p>
                  <p className="mt-1 text-xs font-medium text-indigo-600">{fmtDateTime(a.when)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle action={<Link href="/applications" className="text-xs font-semibold text-indigo-600 hover:underline">View all →</Link>}>Recent applications</SectionTitle>
          <AppTable rows={recent} />
        </Card>
        <Card>
          <SectionTitle action={<Link href="/applicants" className="text-xs font-semibold text-indigo-600 hover:underline">All →</Link>}>Recently added applicants</SectionTitle>
          {recentApplicants.length === 0 ? (
            <Empty title="No applicants yet" action={can(user, "applicants.manage") ? <Link href="/applicants/new" className="btn btn-sm btn-primary">Add applicant</Link> : undefined} />
          ) : (
            <ul className="space-y-2">
              {recentApplicants.map((a) => (
                <li key={a.id}>
                  <Link href={`/applicants/${a.id}`} className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-indigo-50/70">
                    <Avatar name={a.fullName} src={a.photoPath ? `/api/photos/${a.id}` : null} size={38} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{a.fullName}</span>
                      <span className="text-xs text-slate-400">{a.code} · {timeAgo(a.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card>
          <SectionTitle>Pending tasks</SectionTitle>
          {openTasks.length === 0 ? (
            <p className="mb-3 text-sm text-slate-500">No open tasks. 🎉</p>
          ) : (
            <ul className="mb-4 space-y-1.5">
              {openTasks.map((tk) => {
                const d = daysUntil(tk.due);
                return (
                  <li key={tk.id} className="flex items-start gap-2 rounded-xl p-1.5">
                    <form action={toggleTask}>
                      <input type="hidden" name="id" value={tk.id} />
                      <button aria-label="Mark done" className="mt-0.5 text-slate-300 transition hover:text-green-600"><Circle size={20} /></button>
                    </form>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-medium">{tk.title}</p>
                      <p className="text-xs text-slate-400">
                        {tk.assignee ?? "Unassigned"}
                        {tk.due && <> · <span className={d !== null && d < 0 ? "font-semibold text-red-600" : ""}>due {fmtDate(tk.due)}</span></>}
                        {tk.appId && <> · <Link href={`/applications/${tk.appId}`} className="text-indigo-600">application</Link></>}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <details>
            <summary className="btn btn-sm inline-flex"><Plus size={14} /> Add task</summary>
            <Form action={saveTask} resetOnSuccess className="mt-3 space-y-3">
              <input name="title" required placeholder="What needs doing?" className="input" />
              <div className="grid grid-cols-2 gap-2">
                <input name="dueDate" type="date" className="input" />
                <select name="assignedToId" className="input" defaultValue={user.id}>
                  {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <Submit>Create task</Submit>
            </Form>
          </details>
        </Card>

        <Card>
          <SectionTitle>Document expiry monitor</SectionTitle>
          {expiring.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-slate-500"><CheckCircle2 size={16} className="text-green-600" /> No tracked documents expire in the next 90 days.</p>
          ) : (
            <ul className="space-y-2">
              {expiring.map((e) => (
                <li key={e.id} className="inset flex items-center justify-between gap-2 p-3 text-sm">
                  <span className="min-w-0"><b className="block truncate">{e.title}</b><Link href={`/applicants/${e.whoId}`} className="text-xs text-slate-500 hover:underline">{e.who}</Link></span>
                  <Badge tone="amber">{daysUntil(e.expiry)}d left</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle>Recent activity</SectionTitle>
          {activity.length === 0 ? (
            <Empty title="No activity yet" />
          ) : (
            <ul className="space-y-3">
              {activity.map((a) => (
                <li key={a.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-violet-500" />
                  <span className="min-w-0">
                    <span className="block truncate"><b className="font-semibold">{a.userName}</b> · <span className="text-slate-600">{a.action}</span></span>
                    <span className="text-xs text-slate-400">{timeAgo(a.createdAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
