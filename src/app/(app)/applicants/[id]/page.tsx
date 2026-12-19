import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { Pencil, Plus, Phone, Mail } from "lucide-react";
import { db } from "@/db";
import { applicationStatusHistory, applications, auditLogs, clients, countries, documents, internalNotes, users } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { applicantFor } from "@/lib/access";
import { statusLabel } from "@/lib/constants";
import { appBase } from "@/lib/queries";
import { fmtDate, fmtDateTime, maskId, maskPassport, timeAgo, type Params } from "@/lib/utils";
import { addNote, deleteNote } from "@/app/actions/ops";
import { deleteApplicant } from "@/app/actions/applicants";
import { PassportReveal } from "@/components/client-bits";
import { DocumentList, ExpiryBadge, UploadForm, type DocRow } from "@/components/documents-ui";
import { ConfirmButton, Form, Submit } from "@/components/form";
import { Avatar, Card, CountryBadge, Empty, Info, ProgressTracker, PurposeBadge, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ApplicantProfile({ params }: { params: Params<"id"> }) {
  const user = await requireStaff("applicants.view");
  const { id } = await params;
  const a = await applicantFor(user, id);
  if (!a) notFound();
  const [client] = await db.select().from(clients).where(eq(clients.id, a.clientId)).limit(1);
  const [agent] = a.assignedAgentId ? await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, a.assignedAgentId)).limit(1) : [];
  const canDocs = can(user, "documents.view");
  const [apps, docRows, history, notes, activity] = await Promise.all([
    appBase().where(eq(applications.applicantId, id)).orderBy(desc(applications.createdAt)),
    canDocs
      ? db.select({ d: documents, applicationCode: applications.code }).from(documents).leftJoin(applications, eq(applications.id, documents.applicationId)).where(and(eq(documents.applicantId, id), eq(documents.isLatest, true))).orderBy(desc(documents.createdAt))
      : Promise.resolve([]),
    db
      .select({ h: applicationStatusHistory, code: applications.code, by: users.name, flag: countries.flag, country: countries.name })
      .from(applicationStatusHistory)
      .innerJoin(applications, eq(applications.id, applicationStatusHistory.applicationId))
      .innerJoin(countries, eq(countries.id, applications.countryId))
      .leftJoin(users, eq(users.id, applicationStatusHistory.changedBy))
      .where(eq(applications.applicantId, id))
      .orderBy(desc(applicationStatusHistory.createdAt))
      .limit(40),
    db.select({ n: internalNotes, author: users.name }).from(internalNotes).leftJoin(users, eq(users.id, internalNotes.authorId)).where(eq(internalNotes.applicantId, id)).orderBy(desc(internalNotes.createdAt)),
    can(user, "audit.view") ? db.select().from(auditLogs).where(and(eq(auditLogs.entity, "applicant"), eq(auditLogs.entityId, id))).orderBy(desc(auditLogs.createdAt)).limit(15) : Promise.resolve([]),
  ]);
  const docs: DocRow[] = docRows.map((r) => ({ ...r.d, applicationCode: r.applicationCode }));
  const manage = can(user, "applicants.manage");

  return (
    <>
      <div className="card rise relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-r from-blue-500/15 via-indigo-500/10 to-violet-500/15" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar name={a.fullName} src={a.photoPath ? `/api/photos/${a.id}` : null} size={92} />
          <div className="min-w-0 flex-1">
            <Link href="/applicants" className="text-xs font-semibold text-indigo-600 hover:underline">← Applicants</Link>
            <h1 className="text-2xl font-semibold tracking-tight">{a.fullName}</h1>
            <p className="text-sm text-slate-500">{a.code} · {a.nationality ?? "Nationality not set"} · Client: {client ? <Link href={`/clients/${client.id}`} className="text-indigo-600 hover:underline">{client.name}</Link> : "—"}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {apps.length === 0 && <span className="text-xs text-slate-400">No applications yet</span>}
              {apps.map((x) => (
                <span key={x.id} className="inline-flex gap-1"><CountryBadge flag={x.flag} name={x.countryName} /><PurposeBadge purpose={x.purpose} name={x.categoryName} /></span>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">Assigned agent: <b>{agent?.name ?? "Unassigned"}</b></p>
          </div>
          <div className="flex flex-wrap gap-2">
            {a.phone && <a className="btn btn-sm" href={`tel:${a.phone}`}><Phone size={14} /> Call</a>}
            {a.email && <a className="btn btn-sm" href={`mailto:${a.email}`}><Mail size={14} /> Email</a>}
            {manage && <Link href={`/applicants/${a.id}/edit`} className="btn btn-sm"><Pencil size={14} /> Edit</Link>}
            {can(user, "applications.manage") && <Link href={`/applications/new?applicantId=${a.id}`} className="btn btn-sm btn-primary"><Plus size={14} /> Application</Link>}
          </div>
        </div>
      </div>

      <Card className="mt-5">
        <SectionTitle>Application progress</SectionTitle>
        {apps.length === 0 ? (
          <Empty title="No visa applications" text="An applicant can have several applications for different countries." />
        ) : (
          <div className="space-y-5">
            {apps.map((x) => (
              <div key={x.id} className="inset p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <Link href={`/applications/${x.id}`} className="font-semibold text-indigo-700 hover:underline">{x.code}</Link>
                  <CountryBadge flag={x.flag} name={x.countryName} />
                  <PurposeBadge purpose={x.purpose} name={x.categoryName} />
                  <span className="text-xs text-slate-500">{x.categoryName}</span>
                  {x.referenceNumber && <span className="text-xs text-slate-400">Ref {x.referenceNumber}</span>}
                </div>
                <ProgressTracker status={x.status} outcome={x.outcome} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionTitle>Personal information</SectionTitle>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Info label="Date of birth">{fmtDate(a.dob)}</Info>
            <Info label="Gender">{a.gender}</Info>
            <Info label="Passport number"><PassportReveal applicantId={a.id} masked={maskPassport(a.passportNumber)} canReveal={can(user, "passport.reveal")} /></Info>
            <Info label="Personal / NID number"><span className="font-mono">{maskId(a.nidNumber)}</span></Info>
            <Info label="Passport issued">{fmtDate(a.passportIssueDate)}</Info>
            <Info label="Passport expires"><span className="inline-flex flex-wrap items-center gap-2">{fmtDate(a.passportExpiryDate)}<ExpiryBadge date={a.passportExpiryDate} /></span></Info>
            <Info label="Phone">{a.phone}</Info>
            <Info label="Email">{a.email}</Info>
            <Info label="Current address">{a.currentAddress}</Info>
            <Info label="Permanent address">{a.permanentAddress}</Info>
            <Info label="Emergency contact"><span className="whitespace-pre-line">{a.emergencyContact}</span></Info>
            <Info label="Family information"><span className="whitespace-pre-line">{a.familyInfo}</span></Info>
          </dl>
        </Card>
        <Card>
          <SectionTitle>Travel information</SectionTitle>
          <dl className="space-y-4">
            <Info label="Travel history"><span className="whitespace-pre-line">{a.travelHistory}</span></Info>
            <Info label="Previous visa history"><span className="whitespace-pre-line">{a.visaHistory}</span></Info>
          </dl>
        </Card>
      </div>

      {canDocs && (
        <Card className="mt-5" id="documents">
          <SectionTitle>Documentation</SectionTitle>
          <DocumentList docs={docs} user={user} />
          {can(user, "documents.upload") && (
            <details className="mt-4">
              <summary className="btn btn-sm inline-flex"><Plus size={14} /> Upload document</summary>
              <div className="mt-4 max-w-2xl"><UploadForm applicantId={a.id} /></div>
            </details>
          )}
        </Card>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionTitle>Application timeline</SectionTitle>
          {history.length === 0 ? (
            <Empty title="No history yet" />
          ) : (
            <ol className="relative space-y-4 border-l-2 border-indigo-100 pl-5">
              {history.map((h) => (
                <li key={h.h.id} className="relative">
                  <span className="absolute -left-[1.72rem] top-1 h-3 w-3 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 ring-4 ring-white" />
                  <p className="text-sm font-semibold">{h.flag} {h.code} → {statusLabel(h.h.toStatus)}</p>
                  {h.h.note && <p className="text-sm text-slate-600">{h.h.note}</p>}
                  {h.h.evidence && <p className="text-xs text-slate-500">Evidence: {h.h.evidence}</p>}
                  <p className="text-xs text-slate-400">{fmtDateTime(h.h.createdAt)} · {h.by ?? "System"}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card>
          <SectionTitle>Internal notes <span className="ml-1 text-xs font-normal text-slate-400">(never visible to clients)</span></SectionTitle>
          {can(user, "notes.manage") && (
            <Form action={addNote} resetOnSuccess className="mb-4 space-y-2">
              <input type="hidden" name="applicantId" value={a.id} />
              <textarea name="body" required placeholder="Add an internal note…" className="input" />
              <Submit className="btn btn-sm btn-primary">Add note</Submit>
            </Form>
          )}
          {notes.length === 0 ? (
            <p className="text-sm text-slate-500">No notes yet.</p>
          ) : (
            <ul className="space-y-3">
              {notes.map((n) => (
                <li key={n.n.id} className="inset p-3 text-sm">
                  <p className="whitespace-pre-line">{n.n.body}</p>
                  <p className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
                    <span>{n.author ?? "—"} · {timeAgo(n.n.createdAt)}</span>
                    {can(user, "notes.manage") && (
                      <form action={deleteNote}><input type="hidden" name="id" value={n.n.id} /><button className="text-red-500 hover:underline">Delete</button></form>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {can(user, "audit.view") && (
        <Card className="mt-5">
          <SectionTitle>Activity history</SectionTitle>
          {activity.length === 0 ? <p className="text-sm text-slate-500">No recorded activity.</p> : (
            <ul className="divide-y divide-indigo-50 text-sm">
              {activity.map((l) => (
                <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2"><span><b>{l.userName}</b> · {l.action}</span><span className="text-xs text-slate-400">{fmtDateTime(l.createdAt)}</span></li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {manage && (
        <Card className="mt-5 border-red-100">
          <SectionTitle>Danger zone</SectionTitle>
          <form action={deleteApplicant}>
            <input type="hidden" name="id" value={a.id} />
            <ConfirmButton message="Permanently delete this applicant with all applications and documents?">Delete applicant</ConfirmButton>
          </form>
        </Card>
      )}
    </>
  );
}
