import { requireStaff } from "@/lib/auth";
import { ClientForm } from "@/components/entity-forms";
import { Card, PageHeader } from "@/components/ui";

export const metadata = { title: "New client · VisaMOTION365" };

export default async function NewClient() {
  await requireStaff("clients.manage");
  return (
    <>
      <PageHeader title="New client" subtitle="Register a client — the account owner who can have several applicants." back={{ href: "/clients", label: "Clients" }} />
      <Card className="max-w-3xl"><ClientForm /></Card>
    </>
  );
}
