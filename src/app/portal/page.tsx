import Link from "next/link";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import { AlertTriangle, CalendarDays, Mail, Phone } from "lucide-react";
import { db } from "@/db";
import { applicants, applications, appointments, users } from "@/db/schema";
import { requireClient } from "@/lib/auth";
import { appBase, missingRequirements } from "@/lib/queries";
import { fmtDateTime } from "@/lib/utils";
import { Avatar, Card, CountryBadge, Empty, PageHeader, ProgressTracker, PurposeBadge, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "My visa journey · VisaMOTION365" };

export default async function PortalHome() {
  const user = await requireClient();
  const people = await db.select().from(applicants).where(eq(applicants.clientId, user.clientId));
  const ids = people.map((p) => p.id);
  const apps = ids.length ? await appBase().where(inArray(applications.applicantId, ids)) : [];
  const appts = ids.length ? await db.select().from(appointments).where(and(inArray(appointments.applicantId, ids), eq(appointments.status, "scheduled"), gte(appointments.scheduledAt, new Date()))).orderBy(asc(appointments.scheduledAt)).limit(5) : [];
  const missing = await Promise.all(apps.filter((a) => a.status !== "completed").map(async (a) => ({ a, items: await missingRequirements(a.id) })));
  const agentIds = [...new Set(apps.map((a) => a.assignedId).filter((x): x is string => !!x))];
  const agents = agentIds.length ? await db.select({ id: users.id, name: users.name, email: users.email, phone: users.phone }).from(users).where(inArray(users.id, agentIds)) : [];
  const needDocs = missing.filter((m) => m.items.length > 0);

  return (
    <>
      <PageHeader title="Your visa journey" subtitle="Track every application, upload requested documents and stay in touch with your agent." actions={<Link href="/portal/services" className="btn btn-primary">Request a visa service</Link>} />

      {needDocs.length > 0 && (
        <div className="rise mb-5 space-y-2">
          {needDocs.map(({ a, items }) => (
            <Link key={a.id} href={`/portal/applications/${a.id}`} className="flex items-start gap-3 rounded-3xl bg-amber-50/90 px-5 py-4 text-sm text-amber-900 ring-1 ring-amber-200 transition hover:bg-amber-100">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <span><b>{a.flag} {a.applicantName} — {items.length} document{items.length > 1 ? "s" : ""} needed</b><br />{items.slice(0, 4).map((i) => i.name).join(" · ")}{items.length > 4 ? " …" : ""}</span>
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <SectionTitle>Active applications</SectionTitle>
            {apps.length === 0 ? (
              <Empty title="No applications yet" text="Choose a country and visa service to get started — your agency will guide you through each step." action={<Link href="/portal/services" className="btn btn-primary btn-sm">Browse visa services</Link>} />
            ) : (
              <div className="space-y-4">
                {apps.map((a) => (
                  <Link key={a.id} href={`/portal/applications/${a.id}`} className="inset card-hover block p-4">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{a.code}</span>
                      <CountryBadge flag={a.flag} name={a.countryName} />
                      <PurposeBadge purpose={a.purpose} name={a.categoryName} />
                      <span className="text-xs text-slate-500">{a.applicantName}</span>
                    </div>
                    <ProgressTracker status={a.status} outcome={a.outcome} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <SectionTitle>Upcoming appointments</SectionTitle>
            {appts.length === 0 ? <p className="text-sm text-slate-500">No appointments scheduled.</p> : (
              <ul className="space-y-2.5">
                {appts.map((a) => (
                  <li key={a.id} className="inset flex gap-3 p-3"><CalendarDays size={18} className="mt-0.5 text-indigo-600" /><div className="text-sm"><p className="font-semibold">{a.title}</p><p className="text-xs text-slate-500">{fmtDateTime(a.scheduledAt)}</p>{a.location && <p className="text-xs text-slate-500">{a.location}</p>}</div></li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <SectionTitle>Your agent</SectionTitle>
            {agents.length === 0 ? <p className="text-sm text-slate-500">An agent will be assigned to your file shortly.</p> : (
              <ul className="space-y-3">
                {agents.map((g) => (
                  <li key={g.id} className="flex items-center gap-3">
                    <Avatar name={g.name} size={42} />
                    <div className="min-w-0 flex-1 text-sm"><p className="font-semibold">{g.name}</p>
                      <div className="mt-1 flex gap-2">
                        <a className="btn btn-sm" href={`mailto:${g.email}`}><Mail size={13} /> Email</a>
                        {g.phone && <a className="btn btn-sm" href={`tel:${g.phone}`}><Phone size={13} /> Call</a>}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

