import Link from "next/link";
import { desc, ilike, or, sql } from "drizzle-orm";
import { Plus, Search } from "lucide-react";
import { db } from "@/db";
import { applicants, clients, users } from "@/db/schema";
import { can, requireStaff } from "@/lib/auth";
import { fmtDate, str, type SP } from "@/lib/utils";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clients · VisaMOTION365" };

export default async function ClientsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireStaff("clients.view");
  const q = str((await searchParams).q);
  const like = `%${q}%`;
  const rows = await db
    .select({
      id: clients.id, code: clients.code, name: clients.name, email: clients.email, phone: clients.phone, company: clients.company, createdAt: clients.createdAt,
      applicants: sql<number>`(select count(*)::int from ${applicants} where ${applicants.clientId} = ${clients.id})`,
      hasLogin: sql<boolean>`exists (select 1 from ${users} where ${users.clientId} = ${clients.id} and ${users.active})`,
    })
    .from(clients)
    .where(q ? or(ilike(clients.name, like), ilike(clients.email, like), ilike(clients.phone, like), ilike(clients.code, like), ilike(clients.company, like)) : undefined)
    .orderBy(desc(clients.createdAt))
    .limit(300);
  return (
    <>
      <PageHeader title="Clients" subtitle={`${rows.length} client${rows.length === 1 ? "" : "s"}`} actions={can(user, "clients.manage") && <Link href="/clients/new" className="btn btn-primary"><Plus size={16} /> New client</Link>} />
      <Card>
        <form className="relative mb-4 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="Search name, email, phone, company, ID…" className="input !pl-10" />
        </form>
        {rows.length === 0 ? (
          <Empty title="No clients found" text="Create your first client to begin adding applicants." action={can(user, "clients.manage") ? <Link href="/clients/new" className="btn btn-primary btn-sm">New client</Link> : undefined} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Client</th><th>Contact</th><th>Applicants</th><th>Portal</th><th>Created</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`/clients/${r.id}`} className="font-semibold text-indigo-700 hover:underline">{r.name}</Link><div className="text-[0.7rem] text-slate-400">{r.code}{r.company ? ` · ${r.company}` : ""}</div></td>
                    <td>{r.email ?? "—"}<div className="text-xs text-slate-400">{r.phone}</div></td>
                    <td>{r.applicants}</td>
                    <td>{r.hasLogin ? <Badge tone="green">Active login</Badge> : <Badge>No login</Badge>}</td>
                    <td className="whitespace-nowrap text-slate-500">{fmtDate(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
