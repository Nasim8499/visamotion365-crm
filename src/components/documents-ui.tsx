import { and, eq, inArray } from "drizzle-orm";
import { Download, FileText, ImageIcon, AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
import { db } from "@/db";
import { documents, users } from "@/db/schema";
import { can, type SessionUser } from "@/lib/auth";
import { DOC_CATEGORIES, REVIEW_ACTIONS } from "@/lib/constants";
import { signedUrl } from "@/lib/storage";
import { daysUntil, fmtDate, timeAgo } from "@/lib/utils";
import { reviewDocument, deleteDocument, uploadDocument } from "@/app/actions/documents";
import { Form, Submit, ConfirmButton } from "@/components/form";
import { PreviewButton } from "@/components/client-bits";
import { Badge, DocStatusBadge, Empty, Field } from "@/components/ui";

export type DocRow = typeof documents.$inferSelect & { applicantName?: string; applicationCode?: string | null };

export function ExpiryBadge({ date }: { date: string | null }) {
  const d = daysUntil(date);
  if (d === null) return null;
  if (d < 0) return <Badge tone="red"><AlertTriangle size={11} /> Expired {fmtDate(date)}</Badge>;
  if (d <= 90) return <Badge tone="amber"><AlertTriangle size={11} /> Expires in {d}d</Badge>;
  return <Badge tone="slate">Valid to {fmtDate(date)}</Badge>;
}

export async function DocumentList({ docs, user, showApplicant = false, empty }: { docs: DocRow[]; user: SessionUser; showApplicant?: boolean; empty?: string }) {
  if (!docs.length) return <Empty title="No documents yet" text={empty ?? "Uploaded documents will appear here."} />;
  const groups = [...new Set(docs.map((d) => d.groupId))];
  const olds = await db.select().from(documents).where(and(inArray(documents.groupId, groups), eq(documents.isLatest, false)));
  const people = await db.select({ id: users.id, name: users.name }).from(users);
  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.name ?? "—";
  const canReview = user.role !== "client" && can(user, "documents.verify");
  const isClient = user.role === "client";

  return (
    <ul className="space-y-3">
      {docs.map((d) => {
        const versions = olds.filter((o) => o.groupId === d.groupId).sort((a, b) => b.version - a.version);
        const Icon = d.mimeType.startsWith("image/") ? ImageIcon : FileText;
        return (
          <li key={d.id} className="inset p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-indigo-600 shadow-sm"><Icon size={19} /></span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{d.title}</p>
                  <p className="text-xs text-slate-500">
                    {d.category} · v{d.version} · {d.fileName} · {(d.size / 1024).toFixed(0)} KB
                    {showApplicant && d.applicantName ? ` · ${d.applicantName}` : ""}
                    {d.applicationCode ? ` · ${d.applicationCode}` : ""}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <DocStatusBadge status={d.status} />
                    <ExpiryBadge date={d.expiryDate} />
                    <span className="text-[0.7rem] text-slate-400">Uploaded {timeAgo(d.createdAt)} by {nameOf(d.uploadedBy)}</span>
                  </div>
                  {d.reviewNote && (
                    <p className={`mt-2 rounded-xl px-3 py-1.5 text-xs ${d.status === "verified" ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-900"}`}>
                      <b>Reviewer note:</b> {d.reviewNote}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <PreviewButton url={signedUrl(d.id)} mime={d.mimeType} title={d.title} />
                <a className="btn btn-sm" href={signedUrl(d.id) + "&download=1"}><Download size={14} /> Download</a>
              </div>
            </div>

            {(canReview || versions.length > 0) && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-indigo-100/70 pt-3">
                {canReview && (
                  <details className="w-full">
                    <summary className="btn btn-sm inline-flex"><CheckCircle2 size={14} /> Review / verify</summary>
                    <Form action={reviewDocument} className="mt-3 grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
                      <input type="hidden" name="documentId" value={d.id} />
                      <Field label="Result">
                        <select name="status" className="input" defaultValue={d.status === "uploaded" ? "under_review" : d.status}>
                          {REVIEW_ACTIONS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </select>
                      </Field>
                      <Field label="Note (required for reject / resubmit)"><input name="note" className="input" defaultValue={d.reviewNote ?? ""} /></Field>
                      <Submit>Save review</Submit>
                    </Form>
                    <form action={deleteDocument} className="mt-2">
                      <input type="hidden" name="documentId" value={d.id} />
                      <ConfirmButton message="Delete this document version permanently?"><Trash2 size={13} /> Delete file</ConfirmButton>
                    </form>
                  </details>
                )}
                {versions.length > 0 && (
                  <details className="w-full">
                    <summary className="text-xs font-semibold text-indigo-600 hover:underline">Version history ({versions.length} earlier)</summary>
                    <ul className="mt-2 space-y-1.5">
                      {versions.map((v) => (
                        <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/70 px-3 py-2 text-xs">
                          <span>v{v.version} · {v.fileName} · {fmtDate(v.createdAt)} · <DocStatusBadge status={v.status} /></span>
                          {!isClient || true ? (
                            <span className="flex gap-3">
                              <a className="font-semibold text-indigo-600" href={signedUrl(v.id)} target="_blank" rel="noreferrer">View</a>
                              <a className="font-semibold text-indigo-600" href={signedUrl(v.id) + "&download=1"}>Download</a>
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function UploadForm({
  applicantId, applicationId, requirements, compact = false,
}: { applicantId: string; applicationId?: string; requirements?: { id: string; name: string; category: string }[]; compact?: boolean }) {
  return (
    <Form action={uploadDocument} resetOnSuccess className="space-y-3">
      <input type="hidden" name="applicantId" value={applicantId} />
      {applicationId && <input type="hidden" name="applicationId" value={applicationId} />}
      <div className={`grid gap-3 ${compact ? "" : "sm:grid-cols-2"}`}>
        {applicationId && requirements && requirements.length > 0 && (
          <Field label="Checklist item (optional)">
            <select name="requirementId" className="input" defaultValue="">
              <option value="">— Other / not on checklist —</option>
              {requirements.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Category (if not a checklist item)">
          <select name="category" className="input" defaultValue="Additional Supporting Documents">
            {DOC_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Title (if not a checklist item)"><input name="title" className="input" placeholder="e.g. Bank statement — Jan to Jun" /></Field>
        <Field label="Expiry date (if applicable)"><input name="expiryDate" type="date" className="input" /></Field>
      </div>
      <Field label="File (PDF, JPG, PNG, DOCX — max 20 MB)"><input name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png,.docx" className="input" /></Field>
      <Submit>Upload document</Submit>
    </Form>
  );
}

export async function ChecklistView({
  requirements, docs, applicantId, applicationId, canUpload,
}: {
  requirements: { id: string; name: string; category: string; description: string | null; required: boolean }[];
  docs: DocRow[];
  applicantId: string;
  applicationId: string;
  canUpload: boolean;
}) {
  if (!requirements.length) return <Empty title="No checklist configured" text="An administrator can configure the document checklist for this visa category in the country workspace." />;
  const missing = requirements.filter((r) => r.required && !docs.some((d) => d.requirementId === r.id && !["rejected", "resubmission_required"].includes(d.status)));
  return (
    <div className="space-y-3">
      {missing.length > 0 ? (
        <div className="flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <span><b>{missing.length} required document{missing.length > 1 ? "s" : ""} outstanding:</b> {missing.map((m) => m.name).join(" · ")}</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-800"><CheckCircle2 size={17} /> All required checklist items have an uploaded document.</div>
      )}
      <ul className="divide-y divide-indigo-100/60 overflow-hidden rounded-2xl bg-white/50">
        {requirements.map((r) => {
          const doc = docs.find((d) => d.requirementId === r.id);
          return (
            <li key={r.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{r.name} {!r.required && <span className="text-xs font-normal text-slate-400">(optional)</span>}</p>
                <p className="text-xs text-slate-500">{r.category}{r.description ? ` · ${r.description}` : ""}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <DocStatusBadge status={doc ? doc.status : "required"} />
                {canUpload && (
                  <details className="relative">
                    <summary className="btn btn-sm">{doc ? "Replace" : "Upload"}</summary>
                    <div className="glass absolute right-0 z-10 mt-2 w-[min(88vw,22rem)] rounded-2xl p-4">
                      <Form action={uploadDocument} resetOnSuccess className="space-y-3">
                        <input type="hidden" name="applicantId" value={applicantId} />
                        <input type="hidden" name="applicationId" value={applicationId} />
                        <input type="hidden" name="requirementId" value={r.id} />
                        <Field label="Expiry date (if applicable)"><input name="expiryDate" type="date" className="input" /></Field>
                        <input name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png,.docx" className="input" />
                        <Submit>Upload</Submit>
                      </Form>
                    </div>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
