import { can, requireStaff } from "@/lib/auth";
import { roleLabel } from "@/lib/constants";
import { getSetting } from "@/lib/audit";
import { changePasswordAction, updateProfileAction } from "@/app/actions/auth";
import { saveAgencySettings } from "@/app/actions/ops";
import { Form, Submit } from "@/components/form";
import { Badge, Card, Field, PageHeader, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings · VisaMOTION365" };

export default async function SettingsPage() {
  const user = await requireStaff();
  const agency = can(user, "settings.manage")
    ? { name: await getSetting("agency.name", "VisaMOTION365"), email: await getSetting("agency.email", ""), phone: await getSetting("agency.phone", "") }
    : null;
  return (
    <>
      <PageHeader title="Settings" subtitle="Your profile, security and agency preferences." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionTitle>My profile</SectionTitle>
          <p className="mb-4 text-sm text-slate-500">{user.email} · <Badge tone="violet">{roleLabel(user.role)}</Badge></p>
          <Form action={updateProfileAction}>
            <Field label="Full name"><input name="name" defaultValue={user.name} required className="input" /></Field>
            <Field label="Phone"><input name="phone" defaultValue={user.phone ?? ""} className="input" /></Field>
            <Submit>Save profile</Submit>
          </Form>
        </Card>
        <Card>
          <SectionTitle>Change password</SectionTitle>
          <Form action={changePasswordAction} resetOnSuccess>
            <Field label="Current password"><input name="current" type="password" required autoComplete="current-password" className="input" /></Field>
            <Field label="New password"><input name="next" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
            <Field label="Confirm new password"><input name="confirm" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
            <Submit>Update password</Submit>
          </Form>
        </Card>
        {agency && (
          <Card>
            <SectionTitle>Agency details</SectionTitle>
            <Form action={saveAgencySettings}>
              <Field label="Agency name"><input name="name" defaultValue={agency.name} className="input" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Contact email"><input name="email" type="email" defaultValue={agency.email} className="input" /></Field>
                <Field label="Contact phone"><input name="phone" defaultValue={agency.phone} className="input" /></Field>
              </div>
              <Submit>Save agency</Submit>
            </Form>
          </Card>
        )}
      </div>
    </>
  );
}
