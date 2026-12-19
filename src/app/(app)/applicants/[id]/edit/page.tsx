import { notFound } from "next/navigation";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { applicantFor } from "@/lib/access";
import { staffOptions } from "@/lib/queries";
import type { Params } from "@/lib/utils";
import { ApplicantForm } from "@/components/entity-forms";
import { Card, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function EditApplicant({ params }: { params: Params<"id"> }) {
  const user = await requireStaff("applicants.manage");
  const { id } = await params;
  const a = await applicantFor(user, id);
  if (!a) notFound();
  const [cl, staff] = await Promise.all([db.select({ id: clients.id, name: clients.name }).from(clients).orderBy(clients.name), staffOptions()]);
  return (
    <>
      <PageHeader title={`Edit ${a.fullName}`} subtitle={a.code} back={{ href: `/applicants/${a.id}`, label: "Profile" }} />
      <Card className="max-w-4xl"><ApplicantForm applicant={a} clients={cl} staff={staff} countries={[]} categories={[]} /></Card>
    </>
  );
}
