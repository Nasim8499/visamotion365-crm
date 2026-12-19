import Link from "next/link";
import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { ensureCatalog } from "@/lib/seed";
import { loginAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { Form, Submit } from "@/components/form";
import { Field } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · VisaMOTION365" };

export default async function LoginPage() {
  await ensureCatalog();
  const [{ n }] = await db.select({ n: count() }).from(users);
  if (n === 0) redirect("/setup");
  const u = await getUser();
  if (u) redirect(u.role === "client" ? "/portal" : "/dashboard");
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your VisaMOTION365 workspace or client portal."
      footer={<>New client? <Link href="/register" className="font-semibold text-indigo-600 hover:underline">Create a portal account</Link></>}
    >
      <Form action={loginAction}>
        <Field label="Email"><input name="email" type="email" required autoComplete="email" className="input" placeholder="you@example.com" /></Field>
        <Field label="Password"><input name="password" type="password" required autoComplete="current-password" className="input" placeholder="••••••••" /></Field>
        <Submit className="btn btn-primary w-full">Sign in</Submit>
      </Form>
    </AuthShell>
  );
}
