import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants, applicationStatusHistory, applications, appointments, countries, documentRequirements, documents, users, visaCategories } from "@/db/schema";
import { requireClient } from "@/lib/auth";
import { applicationFor } from "@/lib/access";
import { statusLabel } from "@/lib/constants";
import { fmtDate, fmtDateTime, money, type Params } from "@/lib/utils";
import { sendAgentMessage } from "@/app/actions/applications";
import { ChecklistView, DocumentList, UploadForm, type DocRow } from "@/components/documents-ui";
import { Form, Submit } from "@/components/form";
import { Card, CountryBadge, Field, Info, OutcomeBadge, PageHeader, ProgressTracker, PurposeBadge, SectionTitle, StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PortalApplication({ params }: { params: Params<"id"> }) {
  const user = await requireClient();
  const { id } = await params;
  const app = await applicationFor(user, id);
  if (!app) notFound();
  const [[ap], [country], [cat], reqs, docs, history, appts] = await Promise.all([
    db.select().from(applicants).where(eq(applicants.id, app.applicantId)).limit(1),
    db.select().from(countries).where(eq(countries.id, app.countryId)).limit(1),
    db.select().from(visaCategories).where(eq(visaCategories.id, app.visaCategoryId)).limit(1),
    db.select().from(documentRequirements).where(eq(documentRequirements.visaCategoryId, app.visaCategoryId)).orderBy(asc(documentRequirements.sortOrder)),
    db.select().from(documents).where(and(eq(documents.applicationId, id), eq(documents.isLatest, true))).orderBy(desc(documents.createdAt)),
    // Clients see status changes only — never internal notes, evidence references or staff names.
    db.select({ to: applicationStatusHistory.toStatus, at: applicationStatusHistory.createdAt }).from(applicationStatusHistory).where(eq(applicationStatusHistory.applicationId, id)).orderBy(desc(applicationStatusHistory.createdAt)),
    db.select().from(appointments).where(eq(appointments.applicationId, id)).orderBy(desc(appointments.scheduledAt)),
  ]);
  const agent = app.assignedToId ? (await db.select({ name: users.name, email: users.email, phone: users.phone }).from(users).where(eq(users.id, app.assignedToId)).limit(1))[0] : null;
  return (
    <>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{app.code}<StatusBadge status={app.status} outcome={app.outcome} /><OutcomeBadge outcome={app.outcome} /></span>}
        subtitle={<span className="flex flex-wrap items-center gap-2">{ap.fullName}<CountryBadge flag={country.flag} name={country.name} /><PurposeBadge purpose={cat.purpose} /><span>{cat.name}</span></span>}
        back={{ href: "/portal", label: "Overview" }}
      />
      <Card><ProgressTracker status={app.status} outcome={app.outcome} /></Card>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card>
            <SectionTitle>Document requirements</SectionTitle>
            <ChecklistView requirements={reqs} docs={docs as DocRow[]} applicantId={ap.id} applicationId={app.id} canUpload />
          </Card>
          <Card>
            <SectionTitle>Your uploaded documents</SectionTitle>
            <DocumentList docs={docs as DocRow[]} user={user} />
            <details className="mt-4">
              <summary className="btn btn-sm inline-flex">Upload another document</summary>
              <div className="mt-4 max-w-xl"><UploadForm applicantId={ap.id} applicationId={app.id} requirements={reqs} /></div>
            </details>
            <p className="mt-3 text-xs text-slate-400">Files are stored privately and are visible only to you and your agency team.</p>
          </Card>
        </div>
        <aside className="space-y-5">
          <Card>
            <SectionTitle>Application details</SectionTitle>
            <dl className="grid grid-cols-2 gap-3">
              <Info label="Application ID">{app.code}</Info>
              <Info label="Reference no.">{app.referenceNumber}</Info>
              <Info label="Government fee">{money(app.govFee, app.currency)}</Info>
              <Info label="Agency fee">{money(app.agencyFee, app.currency)}</Info>
              <Info label="Created">{fmtDate(app.createdAt)}</Info>
              <Info label="Processing time">{cat.processingTime}</Info>
            </dl>
          </Card>
          <Card>
            <SectionTitle>Progress timeline</SectionTitle>
            <ol className="relative space-y-3 border-l-2 border-indigo-100 pl-5">
              {history.map((h, i) => (
                <li key={i} className="relative"><span className="absolute -left-[1.72rem] top-1 h-3 w-3 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 ring-4 ring-white" /><p className="text-sm font-semibold">{statusLabel(h.to)}</p><p className="text-xs text-slate-400">{fmtDateTime(h.at)}</p></li>
              ))}
            </ol>
          </Card>
          <Card>
            <SectionTitle>Appointments</SectionTitle>
            {appts.length === 0 ? <p className="text-sm text-slate-500">No appointments yet.</p> : (
              <ul className="space-y-2">{appts.map((a) => <li key={a.id} className="inset p-3 text-sm"><p className="font-semibold">{a.title} <span className="text-xs font-normal text-slate-400">({a.status})</span></p><p className="text-xs text-slate-500">{fmtDateTime(a.scheduledAt)}{a.location ? ` · ${a.location}` : ""}</p></li>)}</ul>
            )}
          </Card>
          <Card>
            <SectionTitle>Contact your agent</SectionTitle>
            <p className="mb-3 text-sm text-slate-600">{agent ? <>Assigned to <b>{agent.name}</b> · {agent.email}{agent.phone ? ` · ${agent.phone}` : ""}</> : "Your agency team will respond shortly."}</p>
            <Form action={sendAgentMessage} resetOnSuccess>
              <input type="hidden" name="applicationId" value={app.id} />
              <Field label="Message"><textarea name="message" required className="input" placeholder="Ask a question or share an update…" /></Field>
              <Submit>Send message</Submit>
            </Form>
          </Card>
        </aside>
      </div>
    </>
  );
}
