import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, UserPlus } from "lucide-react";
import { PageHeading } from "@/components/portal/ui";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/misc";
import { ageFromDob, fullName, maskPhone } from "@/lib/utils";
import { activePatients, getPortalContext, type SearchParamsInput } from "@/server/portal/context";

export const metadata: Metadata = { title: "Family" };

export default async function FamilyPage({ searchParams }: { searchParams: SearchParamsInput }) {
  const { account, patient: active } = await getPortalContext(searchParams);
  const members = activePatients(account);

  return (
    <div>
      <PageHeading
        title="Family"
        description={`Everyone here is managed from +91 ${maskPhone(account.phone)}. Switch to a person to see their visits, bills and records.`}
        actions={
          <LinkButton href="/portal/register?new=1" variant="primary">
            <UserPlus className="size-4" aria-hidden />
            Add a family member
          </LinkButton>
        }
      />

      <ul className="grid gap-3 sm:grid-cols-2">
        {members.map((p) => {
          const age = ageFromDob(p.dob);
          const current = p.id === active.id;
          const name = fullName(p);
          return (
            <li key={p.id}>
              <div className="flex h-full items-center gap-4 rounded-[1rem] border border-line bg-white p-4 shadow-soft">
                <Avatar name={name} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold text-ink">{name}</p>
                    {current && <Badge tone="peacock">Viewing</Badge>}
                  </div>
                  <p className="text-sm text-muted">
                    {p.relation === "Self" ? "You" : p.relation}
                    {age !== null ? `, ${age} yrs` : ""}
                    {`, ${p.patientCode}`}
                  </p>
                  {!p.registrationComplete && <p className="mt-1 text-sm text-warning">Details not finished yet</p>}
                </div>
                {p.registrationComplete ? (
                  current ? (
                    <Link href={`/portal/register?edit=${p.id}`} className="rounded-full px-3 py-2 text-sm font-medium text-peacock hover:bg-mist">
                      Edit
                    </Link>
                  ) : (
                    <Link href={`/portal?p=${p.id}`} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-medium text-peacock hover:bg-mist">
                      Switch
                      <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  )
                ) : (
                  <LinkButton href={`/portal/register?edit=${p.id}`} variant="secondary" size="sm">
                    Finish
                  </LinkButton>
                )}
              </div>
            </li>
          );
        })}
        <li>
          <Link
            href="/portal/register?new=1"
            className="flex h-full min-h-[5.5rem] items-center justify-center gap-2 rounded-[1rem] border border-dashed border-line px-4 text-sm font-medium text-peacock transition-colors hover:border-peacock/40 hover:bg-white"
          >
            <UserPlus className="size-4" aria-hidden />
            Add a child, parent or partner
          </Link>
        </li>
      </ul>
    </div>
  );
}
