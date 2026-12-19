import { db } from "@/db";
import { clients } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { categoryOptions, countryOptions, staffOptions } from "@/lib/queries";
import { str, type SP } from "@/lib/utils";
import { ApplicantForm } from "@/components/entity-forms";
import { Card, Empty, PageHeader } from "@/components/ui";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "New applicant · VisaMOTION365" };

export default async function NewApplicant({ searchParams }: { searchParams: SP }) {
  await requireStaff("applicants.manage");
  const sp = await searchParams;
  const [cl, staff, countries, categories] = await Promise.all([db.select({ id: clients.id, name: clients.name }).from(clients).orderBy(clients.name), staffOptions(), countryOptions(), categoryOptions()]);
  return (
    <>
      <PageHeader title="New applicant" subtitle="Create a persistent applicant profile with its own ID." back={{ href: "/applicants", label: "Applicants" }} />
      {cl.length === 0 ? (
        <Card><Empty title="Create a client first" text="Every applicant belongs to a client account." action={<Link href="/clients/new" className="btn btn-primary btn-sm">New client</Link>} /></Card>
      ) : (
        <Card className="max-w-4xl"><ApplicantForm clients={cl} staff={staff} countries={countries} categories={categories} defaultClientId={str(sp.clientId)} /></Card>
      )}
    </>
  );
}
