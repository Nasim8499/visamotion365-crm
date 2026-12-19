import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { registerAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { Form, Submit } from "@/components/form";
import { Field } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create account · VisaMOTION365" };

export default async function RegisterPage() {
  const u = await getUser();
  if (u) redirect("/");
  return (
    <AuthShell
      title="Create your client account"
      subtitle="Track your visa applications, upload documents and message your agent."
      footer={<>Already registered? <Link href="/login" className="font-semibold text-indigo-600 hover:underline">Sign in</Link></>}
    >
      <Form action={registerAction}>
        <Field label="Full name"><input name="name" required autoComplete="name" className="input" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email"><input name="email" type="email" required autoComplete="email" className="input" /></Field>
          <Field label="Phone"><input name="phone" type="tel" autoComplete="tel" className="input" /></Field>
        </div>
        <Field label="Password" hint="At least 8 characters"><input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
        <Submit className="btn btn-primary w-full">Create account</Submit>
      </Form>
    </AuthShell>
  );
}
