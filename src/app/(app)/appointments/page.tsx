import Link from "next/link";
import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import { applicants, applications, appointments, users } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { APPOINTMENT_TYPES } from "@/lib/constants";
import { staffOptions } from "@/lib/queries";
import { fmtDateTime } from "@/lib/utils";
import { deleteAppointment, saveAppointment, setAppointmentStatus } from "@/app/actions/ops";
import { ConfirmButton, Form, Submit } from "@/components/form";
import { Badge, Card, Empty, Field, PageHeader, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Appointments · VisaMOTION365" };

export default async function AppointmentsPage() {
  const user = await requireStaff();
  const manage = can(user, "appointments.manage");
  const select = { a: appointments, who: applicants.fullName, whoId: applicants.id, staff: users.name, appCode: applications.code };
  const mk = () => db.select(select).from(appointments).innerJoin(applicants, eq(applicants.id, appointments.applicantId)).leftJoin(users, eq(users.id, appointments.staffId)).leftJoin(applications, eq(applications.id, appointments.applicationId));
  const now = new Date();
  const [upcoming, past, people, staff] = await Promise.all([
    mk().where(and(gte(appointments.scheduledAt, now), eq(appointments.status, "scheduled"))).orderBy(asc(appointments.scheduledAt)).limit(100),
    mk().where(lt(appointments.scheduledAt, now)).orderBy(desc(appointments.scheduledAt)).limit(30),
    db.select({ id: applicants.id, name: applicants.fullName, code: applicants.code }).from(applicants).orderBy(applicants.fullName).limit(1000),
    staffOptions(),
  ]);
  const Row = ({ r }: { r: (typeof upcoming)[number] }) => (
    <li className="inset flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold">{r.a.title} <Badge tone={r.a.status === "completed" ? "green" : r.a.status === "cancelled" ? "red" : "blue"}>{r.a.status}</Badge></p>
        <p className="text-xs text-slate-500"><Link href={`/applicants/${r.whoId}`} className="hover:underline">{r.who}</Link> · {r.a.type}{r.appCode ? ` · ${r.appCode}` : ""} · {r.a.location ?? "No location"} · with {r.staff ?? "—"}</p>
        <p className="mt-0.5 text-xs font-medium text-indigo-600">{fmtDateTime(r.a.scheduledAt)}</p>
      </div>
      {manage && (
        <div className="flex gap-2">
          {r.a.status === "scheduled" && (
            <form action={setAppointmentStatus} className="flex gap-2">
              <input type="hidden" name="id" value={r.a.id} />
              <button name="status" value="completed" className="btn btn-sm">Done</button>
              <button name="status" value="cancelled" className="btn btn-sm">Cancel</button>
            </form>
          )}
          <form action={deleteAppointment}><input type="hidden" name="id" value={r.a.id} /><ConfirmButton message="Delete this appointment?">Delete</ConfirmButton></form>
        </div>
      )}
    </li>
  );
  return (
    <>
      <PageHeader title="Appointments" subtitle="Consultations, document reviews, biometrics and interviews. Times are in UTC." />
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card>
            <SectionTitle>Upcoming</SectionTitle>
            {upcoming.length === 0 ? <Empty title="No upcoming appointments" /> : <ul className="space-y-2.5">{upcoming.map((r) => <Row key={r.a.id} r={r} />)}</ul>}
          </Card>
          <Card>
            <SectionTitle>Recent & past</SectionTitle>
            {past.length === 0 ? <p className="text-sm text-slate-500">Nothing yet.</p> : <ul className="space-y-2.5">{past.map((r) => <Row key={r.a.id} r={r} />)}</ul>}
          </Card>
        </div>
        {manage && (
          <Card className="h-fit">
            <SectionTitle>Schedule appointment</SectionTitle>
            <Form action={saveAppointment} resetOnSuccess>
              <Field label="Applicant"><select name="applicantId" required className="input" defaultValue=""><option value="" disabled>Select…</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.code}</option>)}</select></Field>
              <Field label="Title"><input name="title" required className="input" /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Type"><select name="type" className="input">{APPOINTMENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
                <Field label="Date & time (UTC)"><input name="scheduledAt" type="datetime-local" required className="input" /></Field>
              </div>
              <Field label="Location / meeting link"><input name="location" className="input" /></Field>
              <Field label="Staff"><select name="staffId" className="input" defaultValue={user.id}>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
              <Field label="Notes"><textarea name="notes" className="input" /></Field>
              <Submit>Schedule</Submit>
            </Form>
          </Card>
        )}
      </div>
    </>
  );
}
