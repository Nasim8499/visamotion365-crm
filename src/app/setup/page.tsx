import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureCatalog } from "@/lib/seed";
import { setupAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { Form, Submit } from "@/components/form";
import { Field } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "First-time setup · VisaMOTION365" };

export default async function SetupPage() {
  await ensureCatalog();
  const [{ n }] = await db.select({ n: count() }).from(users);
  if (n > 0) redirect("/login");
  return (
    <AuthShell title="Set up VisaMOTION365" subtitle="Create the Super Admin account. This screen is only available until the first account exists.">
      <Form action={setupAction}>
        <Field label="Full name"><input name="name" required className="input" /></Field>
        <Field label="Email"><input name="email" type="email" required className="input" /></Field>
        <Field label="Password" hint="At least 8 characters"><input name="password" type="password" required minLength={8} className="input" autoComplete="new-password" /></Field>
        <Submit className="btn btn-primary w-full">Create Super Admin & continue</Submit>
      </Form>
    </AuthShell>
  );
}
