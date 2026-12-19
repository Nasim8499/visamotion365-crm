import { GENDERS } from "@/lib/constants";
import { saveClient } from "@/app/actions/clients";
import { saveApplicant } from "@/app/actions/applicants";
import { Form, Submit } from "@/components/form";
import { VisaPicker } from "@/components/client-bits";
import { Field } from "@/components/ui";

type ClientRow = { id: string; name: string; email: string | null; phone: string | null; company: string | null; address: string | null; notes: string | null };

export function ClientForm({ client }: { client?: ClientRow }) {
  return (
    <Form action={saveClient}>
      {client && <input type="hidden" name="id" value={client.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Client / contact name *"><input name="name" required defaultValue={client?.name} className="input" /></Field>
        <Field label="Company (optional)"><input name="company" defaultValue={client?.company ?? ""} className="input" /></Field>
        <Field label="Email"><input name="email" type="email" defaultValue={client?.email ?? ""} className="input" /></Field>
        <Field label="Phone"><input name="phone" defaultValue={client?.phone ?? ""} className="input" /></Field>
      </div>
      <Field label="Address"><input name="address" defaultValue={client?.address ?? ""} className="input" /></Field>
      <Field label="Notes"><textarea name="notes" defaultValue={client?.notes ?? ""} className="input" /></Field>
      {!client && (
        <div className="inset space-y-3 p-4">
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="createLogin" className="h-4 w-4" /> Create client portal login now</label>
          <Field label="Temporary password" hint="Uses the email above as the username. Min. 8 characters."><input name="password" type="password" minLength={8} autoComplete="new-password" className="input" /></Field>
        </div>
      )}
      <Submit>{client ? "Save client" : "Create client"}</Submit>
    </Form>
  );
}

type ApplicantRow = {
  id: string; clientId: string; fullName: string; nationality: string | null; dob: string | null; gender: string | null; passportNumber: string | null;
  passportIssueDate: string | null; passportExpiryDate: string | null; nidNumber: string | null; phone: string | null; email: string | null; currentAddress: string | null;
  permanentAddress: string | null; emergencyContact: string | null; familyInfo: string | null; travelHistory: string | null; visaHistory: string | null; assignedAgentId: string | null;
};

export function ApplicantForm({
  applicant, clients, staff, countries, categories, defaultClientId,
}: {
  applicant?: ApplicantRow;
  clients: { id: string; name: string }[];
  staff: { id: string; name: string }[];
  countries: { id: string; name: string; flag: string }[];
  categories: { id: string; countryId: string; name: string; purpose: string }[];
  defaultClientId?: string;
}) {
  const a = applicant;
  return (
    <Form action={saveApplicant} className="space-y-6">
      {a && <input type="hidden" name="id" value={a.id} />}
      <section className="space-y-4">
        <h3 className="font-semibold">Identity</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client *">
            <select name="clientId" required defaultValue={a?.clientId ?? defaultClientId ?? ""} className="input">
              <option value="">Select client…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Full name (as on passport) *"><input name="fullName" required defaultValue={a?.fullName} className="input" /></Field>
          <Field label="Nationality"><input name="nationality" defaultValue={a?.nationality ?? ""} className="input" /></Field>
          <Field label="Date of birth"><input name="dob" type="date" defaultValue={a?.dob ?? ""} className="input" /></Field>
          <Field label="Gender">
            <select name="gender" defaultValue={a?.gender ?? ""} className="input"><option value="">—</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select>
          </Field>
          <Field label="Profile photograph (JPG / PNG)"><input name="photo" type="file" accept=".jpg,.jpeg,.png" className="input" /></Field>
        </div>
      </section>
      <section className="space-y-4">
        <h3 className="font-semibold">Passport & ID</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Passport number"><input name="passportNumber" defaultValue={a?.passportNumber ?? ""} autoComplete="off" className="input font-mono uppercase" /></Field>
          <Field label="Personal / NID number"><input name="nidNumber" defaultValue={a?.nidNumber ?? ""} autoComplete="off" className="input" /></Field>
          <Field label="Passport issue date"><input name="passportIssueDate" type="date" defaultValue={a?.passportIssueDate ?? ""} className="input" /></Field>
          <Field label="Passport expiry date"><input name="passportExpiryDate" type="date" defaultValue={a?.passportExpiryDate ?? ""} className="input" /></Field>
        </div>
      </section>
      <section className="space-y-4">
        <h3 className="font-semibold">Contact</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone"><input name="phone" defaultValue={a?.phone ?? ""} className="input" /></Field>
          <Field label="Email"><input name="email" type="email" defaultValue={a?.email ?? ""} className="input" /></Field>
          <Field label="Current address"><textarea name="currentAddress" defaultValue={a?.currentAddress ?? ""} className="input" /></Field>
          <Field label="Permanent address"><textarea name="permanentAddress" defaultValue={a?.permanentAddress ?? ""} className="input" /></Field>
          <Field label="Emergency contact" hint="Name, relationship, phone"><textarea name="emergencyContact" defaultValue={a?.emergencyContact ?? ""} className="input" /></Field>
          <Field label="Family information"><textarea name="familyInfo" defaultValue={a?.familyInfo ?? ""} className="input" /></Field>
        </div>
      </section>
      <section className="space-y-4">
        <h3 className="font-semibold">Travel & visa history</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Travel history"><textarea name="travelHistory" defaultValue={a?.travelHistory ?? ""} className="input" /></Field>
          <Field label="Previous visa history (including refusals)"><textarea name="visaHistory" defaultValue={a?.visaHistory ?? ""} className="input" /></Field>
        </div>
      </section>
      <section className="space-y-4">
        <h3 className="font-semibold">Assignment</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Assigned agent">
            <select name="assignedAgentId" defaultValue={a?.assignedAgentId ?? ""} className="input"><option value="">Unassigned</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </Field>
        </div>
        {!a && (
          <div className="inset space-y-3 p-4">
            <p className="text-sm font-semibold">Start a visa application (optional)</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <VisaPicker countries={countries} categories={categories} />
              <Field label="Application reference number (optional)"><input name="referenceNumber" className="input" /></Field>
            </div>
            <p className="text-xs text-slate-500">New applications always start as “New Lead”. Nothing is submitted to any government.</p>
          </div>
        )}
      </section>
      <Submit>{a ? "Save applicant" : "Create applicant"}</Submit>
    </Form>
  );
}
