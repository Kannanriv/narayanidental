import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus, Users } from "lucide-react";
import { DataTable, PageHeader } from "@/components/dashboard/page-header";
import { Notice, Pager } from "@/components/dashboard/clinical/bits";
import { PatientSearch } from "@/components/dashboard/clinical/patient-search";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { formatDate, relativeDays } from "@/lib/time";
import { formatPaise, fullName } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { ageGender } from "@/server/clinical/format";
import { listPatients } from "@/server/clinical/queries";

export const metadata: Metadata = { title: "Patients" };

const PAGE_SIZE = 25;

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; deleted?: string }> }) {
  const user = await requireStaff("patients");
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 60);
  const page = Math.max(1, Number(sp.page) || 1);
  const billing = can(user.role, "billing");
  const { rows, total } = await listPatients(q, page, PAGE_SIZE);
  const href = (p: number) => `/admin/patients?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <PageHeader
        title="Patients"
        description={q ? `${total} ${total === 1 ? "match" : "matches"} for “${q}”` : `${total} registered`}
        actions={
          <LinkButton href="/admin/patients/new" size="sm">
            <UserPlus className="size-4" aria-hidden />
            Admit patient
          </LinkButton>
        }
      />
      {sp.deleted && <Notice>Patient record archived. Their clinical history is retained.</Notice>}
      <div className="mb-4">
        <PatientSearch initial={q} />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Users className="size-7" aria-hidden />}
          title={q ? "No patients match that search" : "No patients yet"}
          action={<LinkButton href="/admin/patients/new" size="sm" variant="secondary">Admit a patient</LinkButton>}
        >
          {q ? "Check the spelling, or search by the 10-digit mobile number or NDC code." : "Patients appear here after they book online or are admitted at the desk."}
        </EmptyState>
      ) : (
        <>
          <DataTable>
            <thead>
              <tr>
                <th scope="col">Patient</th>
                <th scope="col">Age, gender</th>
                <th scope="col">Mobile</th>
                <th scope="col">Last visit</th>
                {billing && (
                  <th scope="col" className="text-right">
                    Balance due
                  </th>
                )}
                <th scope="col">Registration</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="relative">
                  <td>
                    <Link href={`/admin/patients/${p.id}`} className="font-medium text-ink after:absolute after:inset-0 hover:text-peacock">
                      {fullName(p)}
                    </Link>
                    <span className="block text-xs text-muted tabular">{p.patientCode}</span>
                  </td>
                  <td className="text-ink-soft">{ageGender(p)}</td>
                  <td className="tabular">{p.phone}</td>
                  <td className="whitespace-nowrap">
                    {p.lastVisit ? (
                      <>
                        <span className="tabular">{formatDate(p.lastVisit)}</span>
                        <span className="block text-xs text-muted">{relativeDays(p.lastVisit)}</span>
                      </>
                    ) : (
                      <span className="text-muted">No visits yet</span>
                    )}
                  </td>
                  {billing && <td className={p.balanceDue ? "text-right font-semibold text-danger tabular" : "text-right text-muted tabular"}>{p.balanceDue ? formatPaise(p.balanceDue) : "Nil"}</td>}
                  <td>{p.registrationComplete ? <Badge tone="success">Complete</Badge> : <Badge tone="marigold">Incomplete</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </DataTable>
          <Pager page={page} pageSize={PAGE_SIZE} total={total} href={href} />
        </>
      )}
    </>
  );
}
