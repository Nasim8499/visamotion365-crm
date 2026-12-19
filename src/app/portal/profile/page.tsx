import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { applicants } from "@/db/schema";
import { requireClient } from "@/lib/auth";
import { GENDERS } from "@/lib/constants";
import { fmtDate, maskPassport } from "@/lib/utils";
import { saveMyApplicant, updateMyApplicant } from "@/app/actions/portal";
import { ExpiryBadge } from "@/components/documents-ui";
import { Form, Submit } from "@/components/form";
import { Avatar, Card, Empty, Field, Info, PageHeader, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "My profile · VisaMOTION365" };

export default async function PortalProfile() {
  const user = await requireClient();
  const people = await db.select().from(applicants).where(eq(applicants.clientId, user.clientId)).orderBy(desc(applicants.createdAt));
  return (
    <>
      <PageHeader title="My profile" subtitle="Applicant profiles under your account. Sensitive numbers are masked." />
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {people.length === 0 && <Card><Empty title="No applicant profiles yet" text="Add one using the form to begin." /></Card>}
          {people.map((p) => (
            <Card key={p.id}>
              <div className="mb-4 flex items-center gap-4">
                <Avatar name={p.fullName} src={p.photoPath ? `/api/photos/${p.id}` : null} size={60} />
                <div><h2 className="text-lg font-semibold">{p.fullName}</h2><p className="text-xs text-slate-500">{p.code} · {p.nationality ?? "—"}</p></div>
              </div>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Info label="Date of birth">{fmtDate(p.dob)}</Info>
                <Info label="Gender">{p.gender}</Info>
                <Info label="Passport"><span className="font-mono">{maskPassport(p.passportNumber)}</span></Info>
                <Info label="Passport expiry"><span className="inline-flex flex-wrap items-center gap-2">{fmtDate(p.passportExpiryDate)}<ExpiryBadge date={p.passportExpiryDate} /></span></Info>
                <Info label="Phone">{p.phone}</Info>
                <Info label="Email">{p.email}</Info>
                <Info label="Current address">{p.currentAddress}</Info>
                <Info label="Emergency contact">{p.emergencyContact}</Info>
              </dl>
              <details className="mt-4">
                <summary className="btn btn-sm inline-flex">Update contact details</summary>
                <Form action={updateMyApplicant} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={p.id} />
                  <Field label="Phone"><input name="phone" defaultValue={p.phone ?? ""} className="input" /></Field>
                  <Field label="Email"><input name="email" type="email" defaultValue={p.email ?? ""} className="input" /></Field>
                  <Field label="Current address"><textarea name="currentAddress" defaultValue={p.currentAddress ?? ""} className="input" /></Field>
                  <Field label="Emergency contact"><textarea name="emergencyContact" defaultValue={p.emergencyContact ?? ""} className="input" /></Field>
                  <Submit>Save</Submit>
                </Form>
              </details>
            </Card>
          ))}
        </div>
        <Card className="h-fit">
          <SectionTitle>Add applicant profile</SectionTitle>
          <Form action={saveMyApplicant} resetOnSuccess>
            <Field label="Full name (as on passport) *"><input name="fullName" required className="input" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nationality"><input name="nationality" className="input" /></Field>
              <Field label="Gender"><select name="gender" className="input" defaultValue=""><option value="">—</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></Field>
              <Field label="Date of birth"><input name="dob" type="date" className="input" /></Field>
              <Field label="Passport no."><input name="passportNumber" autoComplete="off" className="input uppercase" /></Field>
              <Field label="Passport issued"><input name="passportIssueDate" type="date" className="input" /></Field>
              <Field label="Passport expires"><input name="passportExpiryDate" type="date" className="input" /></Field>
              <Field label="Phone"><input name="phone" className="input" /></Field>
              <Field label="Email"><input name="email" type="email" className="input" /></Field>
            </div>
            <Field label="Current address"><textarea name="currentAddress" className="input" /></Field>
            <Submit>Create profile</Submit>
          </Form>
        </Card>
      </div>
    </>
  );
}
