import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  applicants, applicationStatusHistory, applications, appointments, countries, documentRequirements, documents, internalNotes, staffAssignments, tasks, users, visaCategories,
} from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { applicationFor } from "@/lib/access";
import { APPOINTMENT_TYPES, EVIDENCE_STATUSES, OUTCOMES, STATUSES, statusLabel } from "@/lib/constants";
import { staffOptions } from "@/lib/queries";
import { fmtDate, fmtDateTime, money, timeAgo, type Params } from "@/lib/utils";
import { addNote, deleteNote, saveAppointment, saveTask, setAppointmentStatus, toggleTask } from "@/app/actions/ops";
import { assignApplication, deleteApplication, updateApplication, updateStatus } from "@/app/actions/applications";
import { ChecklistView, DocumentList, UploadForm, type DocRow } from "@/components/documents-ui";
import { ConfirmButton, Form, Submit } from "@/components/form";
import { Card, CountryBadge, Field, Info, OutcomeBadge, PageHeader, ProgressTracker, PurposeBadge, SectionTitle, StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ApplicationPage({ params }: { params: Params<"id"> }) {
  const user = await requireStaff("applications.view");
  const { id } = await params;
  const app = await applicationFor(user, id);
  if (!app) notFound();
  const [[applicant], [country], [cat], staff] = await Promise.all([
    db.select().from(applicants).where(eq(applicants.id, app.applicantId)).limit(1),
    db.select().from(countries).where(eq(countries.id, app.countryId)).limit(1),
    db.select().from(visaCategories).where(eq(visaCategories.id, app.visaCategoryId)).limit(1),
    staffOptions(),
  ]);
  const canDocs = can(user, "documents.view");
  const [reqs, docRows, history, notes, appts, taskRows, assignments] = await Promise.all([
    db.select().from(documentRequirements).where(eq(documentRequirements.visaCategoryId, app.visaCategoryId)).orderBy(asc(documentRequirements.sortOrder)),
    canDocs ? db.select().from(documents).where(and(eq(documents.applicationId, id), eq(documents.isLatest, true))).orderBy(desc(documents.createdAt)) : Promise.resolve([]),
    db.select({ h: applicationStatusHistory, by: users.name }).from(applicationStatusHistory).leftJoin(users, eq(users.id, applicationStatusHistory.changedBy)).where(eq(applicationStatusHistory.applicationId, id)).orderBy(desc(applicationStatusHistory.createdAt)),
    db.select({ n: internalNotes, author: users.name }).from(internalNotes).leftJoin(users, eq(users.id, internalNotes.authorId)).where(eq(internalNotes.applicationId, id)).orderBy(desc(internalNotes.createdAt)),
    db.select().from(appointments).where(eq(appointments.applicationId, id)).orderBy(desc(appointments.scheduledAt)),
    db.select({ t: tasks, who: users.name }).from(tasks).leftJoin(users, eq(users.id, tasks.assignedToId)).where(eq(tasks.applicationId, id)).orderBy(desc(tasks.createdAt)),
    db.select({ a: staffAssignments, who: users.name }).from(staffAssignments).leftJoin(users, eq(users.id, staffAssignments.staffId)).where(eq(staffAssignments.applicationId, id)).orderBy(desc(staffAssignments.createdAt)).limit(5),
  ]);
  const docs = docRows as DocRow[];
  const status = app.status;

  return (
    <>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{app.code}<StatusBadge status={status} outcome={app.outcome} /><OutcomeBadge outcome={app.outcome} /></span>}
        subtitle={<span className="flex flex-wrap items-center gap-2"><Link href={`/applicants/${applicant.id}`} className="font-semibold text-indigo-600 hover:underline">{applicant.fullName}</Link><CountryBadge flag={country.flag} name={country.name} /><PurposeBadge purpose={cat.purpose} name={cat.name} /><span>{cat.name}</span></span>}
        back={{ href: "/applications", label: "Applications" }}
      />
      <Card><ProgressTracker status={status} outcome={app.outcome} /></Card>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {canDocs && (
            <Card id="documents">
              <SectionTitle>Required document checklist</SectionTitle>
              <ChecklistView requirements={reqs} docs={docs} applicantId={applicant.id} applicationId={app.id} canUpload={can(user, "documents.upload")} />
            </Card>
          )}
          {canDocs && (
            <Card>
              <SectionTitle>Application documents</SectionTitle>
              <DocumentList docs={docs} user={user} />
              {can(user, "documents.upload") && (
                <details className="mt-4">
                  <summary className="btn btn-sm inline-flex">Upload other document</summary>
                  <div className="mt-4 max-w-2xl"><UploadForm applicantId={applicant.id} applicationId={app.id} requirements={reqs} /></div>
                </details>
              )}
            </Card>
          )}
          <Card>
            <SectionTitle>Status history</SectionTitle>
            <ol className="relative space-y-4 border-l-2 border-indigo-100 pl-5">
              {history.map((h) => (
                <li key={h.h.id} className="relative">
                  <span className="absolute -left-[1.72rem] top-1 h-3 w-3 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 ring-4 ring-white" />
                  <p className="text-sm font-semibold">{h.h.fromStatus ? `${statusLabel(h.h.fromStatus)} → ` : ""}{statusLabel(h.h.toStatus)} {h.h.outcome && h.h.toStatus !== "new_lead" ? <OutcomeBadge outcome={h.h.outcome} /> : null}</p>
                  {h.h.note && <p className="text-sm text-slate-600">{h.h.note}</p>}
                  {h.h.evidence && <p className="text-xs text-slate-500"><b>Evidence:</b> {h.h.evidence}</p>}
                  <p className="text-xs text-slate-400">{fmtDateTime(h.h.createdAt)} · {h.by ?? "System"}</p>
                </li>
              ))}
            </ol>
          </Card>
          <Card>
            <SectionTitle>Internal notes <span className="ml-1 text-xs font-normal text-slate-400">(staff only)</span></SectionTitle>
            {can(user, "notes.manage") && (
              <Form action={addNote} resetOnSuccess className="mb-4 space-y-2">
                <input type="hidden" name="applicantId" value={applicant.id} />
                <input type="hidden" name="applicationId" value={app.id} />
                <textarea name="body" required placeholder="Internal comment…" className="input" />
                <Submit className="btn btn-sm btn-primary">Add note</Submit>
              </Form>
            )}
            {notes.length === 0 ? <p className="text-sm text-slate-500">No notes for this application.</p> : (
              <ul className="space-y-3">
                {notes.map((n) => (
                  <li key={n.n.id} className="inset p-3 text-sm">
                    <p className="whitespace-pre-line">{n.n.body}</p>
                    <p className="mt-1.5 flex justify-between text-xs text-slate-400"><span>{n.author} · {timeAgo(n.n.createdAt)}</span>
                      {can(user, "notes.manage") && <form action={deleteNote}><input type="hidden" name="id" value={n.n.id} /><button className="text-red-500 hover:underline">Delete</button></form>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          {can(user, "applications.status") && (
            <Card>
              <SectionTitle>Update status</SectionTitle>
              <Form action={updateStatus}>
                <input type="hidden" name="applicationId" value={app.id} />
                <Field label="New status">
                  <select name="status" className="input" defaultValue="">
                    <option value="" disabled>Select status…</option>
                    {STATUSES.map((s) => <option key={s.key} value={s.key} disabled={s.key === status}>{s.label}{EVIDENCE_STATUSES.includes(s.key) ? " (evidence required)" : ""}</option>)}
                  </select>
                </Field>
                <Field label="Note *"><textarea name="note" required className="input" placeholder="What happened?" /></Field>
                <Field label="Evidence / official reference" hint="Required for Submission, Processing, Decision & Completed — e.g. portal receipt number, decision letter ref."><input name="evidence" className="input" /></Field>
                <Field label="Decision outcome" hint="Only if an official decision has been received.">
                  <select name="outcome" className="input" defaultValue=""><option value="">— none —</option>{OUTCOMES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</select>
                </Field>
                <p className="text-xs text-slate-500">Statuses are never changed automatically. Only record milestones backed by verified evidence.</p>
                <Submit>Save status</Submit>
              </Form>
            </Card>
          )}

          <Card>
            <SectionTitle>Details & assignment</SectionTitle>
            <dl className="mb-4 grid grid-cols-2 gap-3">
              <Info label="Application ID">{app.code}</Info>
              <Info label="Reference no.">{app.referenceNumber}</Info>
              <Info label="Government fee">{money(app.govFee, app.currency)}</Info>
              <Info label="Agency fee">{money(app.agencyFee, app.currency)}</Info>
              <Info label="Created">{fmtDate(app.createdAt)}</Info>
              <Info label="Submitted">{fmtDate(app.submittedAt)}</Info>
            </dl>
            {can(user, "applications.assign") && (
              <Form action={assignApplication} className="mb-4 flex items-end gap-2">
                <input type="hidden" name="applicationId" value={app.id} />
                <Field label="Assigned to" className="flex-1">
                  <select name="staffId" className="input" defaultValue={app.assignedToId ?? ""}><option value="">Unassigned</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
                </Field>
                <Submit className="btn btn-sm btn-primary">Assign</Submit>
              </Form>
            )}
            {assignments.length > 0 && <p className="mb-3 text-xs text-slate-400">Assignment log: {assignments.map((x) => `${x.who} (${fmtDate(x.a.createdAt)})`).join(" → ")}</p>}
            {can(user, "applications.manage") && (
              <details>
                <summary className="btn btn-sm inline-flex">Edit details & fees</summary>
                <Form action={updateApplication} className="mt-3 space-y-3">
                  <input type="hidden" name="applicationId" value={app.id} />
                  <Field label="Reference number"><input name="referenceNumber" defaultValue={app.referenceNumber ?? ""} className="input" /></Field>
                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Gov. fee"><input name="govFee" type="number" step="0.01" min="0" defaultValue={app.govFee ?? ""} className="input" /></Field>
                    <Field label="Agency fee"><input name="agencyFee" type="number" step="0.01" min="0" defaultValue={app.agencyFee ?? ""} className="input" /></Field>
                    <Field label="Currency"><input name="currency" defaultValue={app.currency} maxLength={5} className="input uppercase" /></Field>
                  </div>
                  <Field label="Notes"><textarea name="notes" defaultValue={app.notes ?? ""} className="input" /></Field>
                  <Submit>Save details</Submit>
                </Form>
              </details>
            )}
          </Card>

          <Card>
            <SectionTitle>Appointments</SectionTitle>
            {appts.length === 0 ? <p className="mb-3 text-sm text-slate-500">None scheduled.</p> : (
              <ul className="mb-3 space-y-2">
                {appts.map((a) => (
                  <li key={a.id} className="inset p-3 text-sm">
                    <p className="font-semibold">{a.title} <span className="text-xs font-normal text-slate-400">({a.status})</span></p>
                    <p className="text-xs text-slate-500">{fmtDateTime(a.scheduledAt)} · {a.location ?? a.type}</p>
                    {a.status === "scheduled" && can(user, "appointments.manage") && (
                      <form action={setAppointmentStatus} className="mt-1 flex gap-2 text-xs">
                        <input type="hidden" name="id" value={a.id} />
                        <button name="status" value="completed" className="font-semibold text-green-700">Mark done</button>
                        <button name="status" value="cancelled" className="font-semibold text-red-600">Cancel</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {can(user, "appointments.manage") && (
              <details>
                <summary className="btn btn-sm inline-flex">Schedule appointment</summary>
                <Form action={saveAppointment} resetOnSuccess className="mt-3 space-y-3">
                  <input type="hidden" name="applicantId" value={applicant.id} />
                  <input type="hidden" name="applicationId" value={app.id} />
                  <Field label="Title"><input name="title" required className="input" placeholder="e.g. Document review" /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Type"><select name="type" className="input">{APPOINTMENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
                    <Field label="Date & time (UTC)"><input name="scheduledAt" type="datetime-local" required className="input" /></Field>
                  </div>
                  <Field label="Location / link"><input name="location" className="input" /></Field>
                  <Field label="Staff"><select name="staffId" className="input" defaultValue={user.id}>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
                  <Submit>Schedule</Submit>
                </Form>
              </details>
            )}
          </Card>

          <Card>
            <SectionTitle>Tasks</SectionTitle>
            {taskRows.length > 0 && (
              <ul className="mb-3 space-y-1.5 text-sm">
                {taskRows.map((x) => (
                  <li key={x.t.id} className="flex items-center justify-between gap-2">
                    <span className={x.t.status === "done" ? "text-slate-400 line-through" : ""}>{x.t.title} <span className="text-xs text-slate-400">· {x.who}</span></span>
                    <form action={toggleTask}><input type="hidden" name="id" value={x.t.id} /><button className="text-xs font-semibold text-indigo-600">{x.t.status === "done" ? "Reopen" : "Done"}</button></form>
                  </li>
                ))}
              </ul>
            )}
            <Form action={saveTask} resetOnSuccess className="space-y-2">
              <input type="hidden" name="applicationId" value={app.id} />
              <input name="title" required placeholder="New task…" className="input" />
              <div className="grid grid-cols-2 gap-2">
                <input name="dueDate" type="date" className="input" />
                <select name="assignedToId" className="input" defaultValue={app.assignedToId ?? user.id}>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              </div>
              <Submit className="btn btn-sm btn-primary">Add task</Submit>
            </Form>
          </Card>

          {["super_admin", "admin"].includes(user.role) && (
            <Card className="border-red-100">
              <form action={deleteApplication}>
                <input type="hidden" name="id" value={app.id} />
                <ConfirmButton message="Delete this application and its documents permanently?">Delete application</ConfirmButton>
              </form>
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}
