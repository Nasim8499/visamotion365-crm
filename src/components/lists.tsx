import Link from "next/link";
import { fmtDate, maskPassport } from "@/lib/utils";
import type { AppRow } from "@/lib/queries";
import { Avatar, CountryBadge, Empty, OutcomeBadge, PurposeBadge, StatusBadge } from "@/components/ui";

export function AppTable({ rows, hideApplicant = false, hrefBase = "/applications" }: { rows: AppRow[]; hideApplicant?: boolean; hrefBase?: string }) {
  if (!rows.length) return <Empty title="No applications found" text="Applications matching your filters will appear here." />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Application</th>
            {!hideApplicant && <th>Applicant</th>}
            <th>Country</th>
            <th>Visa purpose</th>
            <th>Status</th>
            <th>Agent</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={`${hrefBase}/${r.id}`} className="font-semibold text-indigo-700 hover:underline">{r.code}</Link>
                {r.referenceNumber && <div className="text-[0.7rem] text-slate-400">Ref {r.referenceNumber}</div>}
              </td>
              {!hideApplicant && (
                <td>
                  <Link href={`/applicants/${r.applicantId}`} className="font-medium hover:underline">{r.applicantName}</Link>
                  <div className="text-[0.7rem] text-slate-400">{r.applicantCode}</div>
                </td>
              )}
              <td><CountryBadge flag={r.flag} name={r.countryName} /></td>
              <td><PurposeBadge purpose={r.purpose} name={r.categoryName} /></td>
              <td><div className="flex flex-wrap gap-1"><StatusBadge status={r.status} outcome={r.outcome} /><OutcomeBadge outcome={r.outcome} /></div></td>
              <td className="text-slate-600">{r.assignedName ?? <span className="text-slate-400">Unassigned</span>}</td>
              <td className="whitespace-nowrap text-slate-500">{fmtDate(r.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type ApplicantRow = {
  id: string;
  code: string;
  fullName: string;
  photoPath: string | null;
  nationality: string | null;
  passportNumber: string | null;
  phone: string | null;
  createdAt: Date;
  clientName?: string | null;
  agentName?: string | null;
};

export function ApplicantTable({ rows }: { rows: ApplicantRow[] }) {
  if (!rows.length) return <Empty title="No applicants found" text="Create an applicant profile to start a visa application." />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Applicant</th>
            <th>Nationality</th>
            <th>Passport</th>
            <th>Phone</th>
            <th>Client</th>
            <th>Agent</th>
            <th>Added</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={`/applicants/${r.id}`} className="flex items-center gap-3">
                  <Avatar name={r.fullName} src={r.photoPath ? `/api/photos/${r.id}` : null} size={36} />
                  <span>
                    <span className="block font-semibold text-slate-900 hover:underline">{r.fullName}</span>
                    <span className="text-[0.7rem] text-slate-400">{r.code}</span>
                  </span>
                </Link>
              </td>
              <td>{r.nationality ?? "—"}</td>
              <td className="font-mono text-xs">{maskPassport(r.passportNumber)}</td>
              <td className="whitespace-nowrap">{r.phone ?? "—"}</td>
              <td>{r.clientName ?? "—"}</td>
              <td>{r.agentName ?? <span className="text-slate-400">Unassigned</span>}</td>
              <td className="whitespace-nowrap text-slate-500">{fmtDate(r.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
