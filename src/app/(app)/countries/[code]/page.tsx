import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { ExternalLink, Trash2 } from "lucide-react";
import { db } from "@/db";
import { applicants, applications, countries, documentRequirements, documents, visaCategories } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { DOC_CATEGORIES, PURPOSES, STATUSES, accentFor, purposeIcon, purposeLabel } from "@/lib/constants";
import { appBase } from "@/lib/queries";
import { daysUntil, fmtDate, money, str, type Params, type SP } from "@/lib/utils";
import { deleteRequirement, deleteVisaCategory, saveCountry, saveRequirement, saveVisaCategory } from "@/app/actions/catalog";
import { AppTable, ApplicantTable } from "@/components/lists";
import { ConfirmButton, Form, Submit } from "@/components/form";
import { Badge, Card, Empty, Field, Info, PageHeader, SectionTitle, Tabs } from "@/components/ui";
import { ExpiryBadge } from "@/components/documents-ui";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "visas", label: "Visa categories" },
  { key: "applications", label: "Applications" },
  { key: "applicants", label: "Applicants" },
  { key: "stages", label: "Processing stages" },
  { key: "expiry", label: "Document expiry" },
  { key: "notes", label: "Notes & links" },
];

export default async function CountryWorkspace({ params, searchParams }: { params: Params<"code">; searchParams: SP }) {
  const user = await requireStaff();
  const { code } = await params;
  const tab = str((await searchParams).tab) || "overview";
  const [c] = await db.select().from(countries).where(eq(countries.code, code.toLowerCase())).limit(1);
  if (!c) notFound();
  const manage = can(user, "catalog.manage");
  const [cats, reqs] = await Promise.all([
    db.select().from(visaCategories).where(eq(visaCategories.countryId, c.id)).orderBy(asc(visaCategories.purpose), asc(visaCategories.name)),
    db.select().from(documentRequirements).innerJoin(visaCategories, eq(visaCategories.id, documentRequirements.visaCategoryId)).where(eq(visaCategories.countryId, c.id)).orderBy(asc(documentRequirements.sortOrder)),
  ]);
  const [a, b] = accentFor(c.code);
  const base = `/countries/${c.code}`;
  const canApps = can(user, "applications.view");

  const stats = await db
    .select({ status: applications.status, n: sql<number>`count(*)::int` })
    .from(applications)
    .where(eq(applications.countryId, c.id))
    .groupBy(applications.status);
  const totalApps = stats.reduce((s, x) => s + x.n, 0);
  const activeApps = stats.filter((s) => s.status !== "completed").reduce((s, x) => s + x.n, 0);

  return (
    <>
      <div className="card rise relative mb-5 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-[0.14]" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} />
        <div className="relative flex items-center gap-5">
          <span className="text-6xl leading-none sm:text-7xl">{c.flag}</span>
          <div className="min-w-0">
            <Link href="/countries" className="text-xs font-semibold text-indigo-600 hover:underline">← Country Directory</Link>
            <h1 className="text-3xl font-semibold tracking-tight">{c.name}</h1>
            <p className="text-sm text-slate-600">{activeApps} active · {totalApps} total applications · {cats.filter((x) => x.active).length} visa categories {!c.active && <Badge tone="red">Inactive</Badge>}</p>
          </div>
        </div>
      </div>
      <Tabs tabs={TABS} active={tab} base={base} />

      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <SectionTitle>Country overview</SectionTitle>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{c.overview || "No overview written yet."}</p>
            <h3 className="mb-2 mt-6 text-sm font-semibold">Available visa categories</h3>
            {cats.filter((x) => x.active).length === 0 ? <Empty title="No visa categories configured" text="Administrators can add the categories actually offered for this country." /> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {PURPOSES.map((p) => {
                  const list = cats.filter((x) => x.purpose === p.key && x.active);
                  return (
                    <div key={p.key} className={`inset p-3 ${list.length ? "" : "opacity-50"}`}>
                      <p className="text-sm font-semibold">{p.icon} {p.label}</p>
                      {list.length ? list.map((x) => <p key={x.id} className="text-xs text-slate-600">• {x.name}</p>) : <p className="text-xs text-slate-400">Not offered / not configured</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
          <div className="space-y-5">
            <Card>
              <SectionTitle>Official immigration links</SectionTitle>
              {c.officialLinks.length === 0 ? <p className="text-sm text-slate-500">No links added.</p> : (
                <ul className="space-y-2">
                  {c.officialLinks.map((l) => (
                    <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 rounded-2xl bg-white/70 px-3 py-2.5 text-sm font-medium text-indigo-700 transition hover:bg-white">{l.label}<ExternalLink size={14} /></a></li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-slate-400">Always confirm requirements and fees on the official website — rules change.</p>
            </Card>
            {manage && (
              <Card>
                <SectionTitle>Edit workspace</SectionTitle>
                <Form action={saveCountry}>
                  <input type="hidden" name="id" value={c.id} />
                  <Field label="Name"><input name="name" defaultValue={c.name} required className="input" /></Field>
                  <Field label="Overview"><textarea name="overview" defaultValue={c.overview ?? ""} className="input" rows={5} /></Field>
                  <Field label="Official links" hint="One per line: Label | https://url"><textarea name="links" className="input" rows={3} defaultValue={c.officialLinks.map((l) => `${l.label} | ${l.url}`).join("\n")} /></Field>
                  <input type="hidden" name="notes" value={c.notes ?? ""} />
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={c.active} /> Country active</label>
                  <Submit>Save</Submit>
                </Form>
              </Card>
            )}
          </div>
        </div>
      )}

      {tab === "visas" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-500">Each visa category carries its own eligibility notes, fees and document checklist. Only categories configured here can be selected for applications to {c.name}.</p>
          {cats.length === 0 && <Card><Empty title="No categories yet" text="Add the visa categories this country actually offers." /></Card>}
          {cats.map((v) => {
            const list = reqs.filter((r) => r.visa_categories.id === v.id).map((r) => r.document_requirements);
            return (
              <Card key={v.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-violet-600">{purposeIcon(v.purpose)} {purposeLabel(v.purpose)}</p>
                    <h3 className="text-lg font-semibold">{v.name} {!v.active && <Badge tone="red">Inactive</Badge>}</h3>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <p>Gov. fee: <b className="text-slate-800">{money(v.govFee, v.currency)}</b></p>
                    <p>Agency fee: <b className="text-slate-800">{money(v.agencyFee, v.currency)}</b></p>
                  </div>
                </div>
                <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2"><Info label="Eligibility requirements"><span className="whitespace-pre-line">{v.eligibility}</span></Info></div>
                  <div className="space-y-3">
                    <Info label="Processing time">{v.processingTime}</Info>
                    <Info label="Official page">{v.officialUrl ? <a href={v.officialUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">Open ↗</a> : null}</Info>
                  </div>
                </dl>
                <h4 className="mb-2 mt-5 text-sm font-semibold">Required document checklist ({list.length})</h4>
                <ul className="grid gap-1.5 sm:grid-cols-2">
                  {list.map((r) => (
                    <li key={r.id} className="inset flex items-center justify-between gap-2 px-3 py-2 text-sm">
                      <span className="min-w-0"><span className="block truncate">{r.name}</span><span className="text-[0.68rem] text-slate-400">{r.category} · {r.required ? "Required" : "Optional"}</span></span>
                      {manage && (
                        <form action={deleteRequirement}><input type="hidden" name="id" value={r.id} /><button aria-label="Remove checklist item" className="text-slate-400 hover:text-red-600"><Trash2 size={15} /></button></form>
                      )}
                    </li>
                  ))}
                </ul>
                {manage && (
                  <div className="mt-4 space-y-3">
                    <details>
                      <summary className="btn btn-sm inline-flex">+ Add checklist item</summary>
                      <Form action={saveRequirement} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
                        <input type="hidden" name="visaCategoryId" value={v.id} />
                        <Field label="Document category"><select name="category" className="input">{DOC_CATEGORIES.map((d) => <option key={d}>{d}</option>)}</select></Field>
                        <Field label="Checklist item name"><input name="name" required className="input" /></Field>
                        <Field label="Description" className="sm:col-span-2"><input name="description" className="input" /></Field>
                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="required" defaultChecked /> Required</label>
                        <Submit>Add item</Submit>
                      </Form>
                    </details>
                    <details>
                      <summary className="btn btn-sm inline-flex">Edit category</summary>
                      <CategoryForm countryId={c.id} v={v} />
                      <form action={deleteVisaCategory} className="mt-2"><input type="hidden" name="id" value={v.id} /><ConfirmButton message="Delete this visa category? (Categories already used by applications are deactivated instead.)">Delete category</ConfirmButton></form>
                    </details>
                  </div>
                )}
              </Card>
            );
          })}
          {manage && (
            <Card>
              <SectionTitle>Add visa category</SectionTitle>
              <CategoryForm countryId={c.id} />
            </Card>
          )}
        </div>
      )}

      {tab === "applications" && (
        <Card><SectionTitle>Application records</SectionTitle>{canApps ? <AppTable rows={await appBase().where(eq(applications.countryId, c.id)).orderBy(desc(applications.createdAt)).limit(200)} /> : <Empty title="Restricted" />}</Card>
      )}

      {tab === "applicants" && (
        <Card>
          <SectionTitle>Applicant directory</SectionTitle>
          {await (async () => {
            const rows = await db
              .selectDistinctOn([applicants.id], { a: applicants })
              .from(applicants)
              .innerJoin(applications, eq(applications.applicantId, applicants.id))
              .where(eq(applications.countryId, c.id));
            return <ApplicantTable rows={rows.map((r) => r.a)} />;
          })()}
        </Card>
      )}

      {tab === "stages" && (
        <Card>
          <SectionTitle>Processing stages — {c.name}</SectionTitle>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {STATUSES.map((s, i) => {
              const n = stats.find((x) => x.status === s.key)?.n ?? 0;
              return (
                <li key={s.key} className="inset flex items-center gap-3 p-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-violet-500 text-xs font-bold text-white">{i + 1}</span>
                  <span className="flex-1 text-sm font-medium">{s.label}</span>
                  <span className="text-lg font-semibold">{n}</span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      {tab === "expiry" && (
        <Card>
          <SectionTitle>Document & passport expiry monitoring</SectionTitle>
          {await (async () => {
            const limit = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);
            const today = new Date().toISOString().slice(0, 10);
            const [docRows, ppRows] = await Promise.all([
              can(user, "documents.view")
                ? db.select({ id: documents.id, title: documents.title, expiry: documents.expiryDate, name: applicants.fullName, aid: applicants.id }).from(documents).innerJoin(applications, eq(applications.id, documents.applicationId)).innerJoin(applicants, eq(applicants.id, documents.applicantId)).where(and(eq(applications.countryId, c.id), eq(documents.isLatest, true), isNotNull(documents.expiryDate), lte(documents.expiryDate, limit))).orderBy(asc(documents.expiryDate))
                : Promise.resolve([]),
              db.selectDistinctOn([applicants.id], { name: applicants.fullName, aid: applicants.id, expiry: applicants.passportExpiryDate }).from(applicants).innerJoin(applications, eq(applications.applicantId, applicants.id)).where(and(eq(applications.countryId, c.id), isNotNull(applicants.passportExpiryDate), lte(applicants.passportExpiryDate, limit))),
            ]);
            void today; void gte;
            const rows = [...docRows.map((d) => ({ key: d.id, label: d.title, kind: "Document", ...d })), ...ppRows.map((p) => ({ key: "p" + p.aid, label: "Passport", kind: "Passport", title: "Passport", id: p.aid, ...p }))].sort((x, y) => (x.expiry ?? "").localeCompare(y.expiry ?? ""));
            if (!rows.length) return <Empty title="Nothing expiring soon" text="Documents and passports expiring within 180 days for applicants of this country appear here." />;
            return (
              <ul className="divide-y divide-indigo-50">
                {rows.map((r) => (
                  <li key={r.key} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <span><b>{r.label}</b> <span className="text-slate-400">· {r.kind}</span><br /><Link href={`/applicants/${r.aid}`} className="text-xs text-indigo-600 hover:underline">{r.name}</Link></span>
                    <span className="flex items-center gap-2"><span className="text-slate-500">{fmtDate(r.expiry)}</span><ExpiryBadge date={r.expiry} />{daysUntil(r.expiry) === null && null}</span>
                  </li>
                ))}
              </ul>
            );
          })()}
        </Card>
      )}

      {tab === "notes" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <SectionTitle>Country-specific notes</SectionTitle>
            {manage ? (
              <Form action={saveCountry}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="name" value={c.name} />
                <input type="hidden" name="overview" value={c.overview ?? ""} />
                <textarea name="links" className="hidden" defaultValue={c.officialLinks.map((l) => `${l.label} | ${l.url}`).join("\n")} />
                <input type="hidden" name="active" value={c.active ? "on" : ""} />
                <Field label="Internal notes for this destination"><textarea name="notes" rows={10} defaultValue={c.notes ?? ""} className="input" placeholder="Embassy contacts, biometrics rules, common refusal reasons, local tips…" /></Field>
                <Submit>Save notes</Submit>
              </Form>
            ) : <p className="whitespace-pre-line text-sm">{c.notes || "No notes."}</p>}
          </Card>
          <Card>
            <SectionTitle>Official links</SectionTitle>
            {c.officialLinks.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="mb-2 block rounded-2xl bg-white/70 px-3 py-2.5 text-sm font-medium text-indigo-700 hover:bg-white">{l.label} ↗<span className="block text-xs font-normal text-slate-400">{l.url}</span></a>)}
          </Card>
        </div>
      )}
    </>
  );
}

function CategoryForm({ countryId, v }: { countryId: string; v?: typeof visaCategories.$inferSelect }) {
  return (
    <Form action={saveVisaCategory} resetOnSuccess={!v} className="mt-3 space-y-3">
      {v && <input type="hidden" name="id" value={v.id} />}
      <input type="hidden" name="countryId" value={countryId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Visa purpose"><select name="purpose" defaultValue={v?.purpose ?? "visitor"} className="input">{PURPOSES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></Field>
        <Field label="Category name"><input name="name" required defaultValue={v?.name} className="input" placeholder="e.g. Skilled Worker Visa" /></Field>
        <Field label="Government fee"><input name="govFee" type="number" min="0" step="0.01" defaultValue={v?.govFee ?? ""} className="input" /></Field>
        <Field label="Agency fee"><input name="agencyFee" type="number" min="0" step="0.01" defaultValue={v?.agencyFee ?? ""} className="input" /></Field>
        <Field label="Currency"><input name="currency" maxLength={5} defaultValue={v?.currency ?? "USD"} className="input uppercase" /></Field>
        <Field label="Processing time"><input name="processingTime" defaultValue={v?.processingTime ?? ""} className="input" placeholder="e.g. 15–30 working days" /></Field>
        <Field label="Official page URL" className="sm:col-span-2"><input name="officialUrl" type="url" defaultValue={v?.officialUrl ?? ""} className="input" /></Field>
        <Field label="Eligibility requirements" className="sm:col-span-2"><textarea name="eligibility" rows={4} defaultValue={v?.eligibility ?? ""} className="input" /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={v?.active ?? true} /> Available for new applications</label>
      <Submit>{v ? "Save category" : "Add category"}</Submit>
    </Form>
  );
}
