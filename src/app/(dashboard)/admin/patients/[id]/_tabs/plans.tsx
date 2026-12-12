import { ClipboardList, Plus } from "lucide-react";
import { Section } from "@/components/dashboard/clinical/bits";
import { PlanBuilder, PlanCard } from "@/components/dashboard/clinical/plans";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { formatDate } from "@/lib/time";
import { can } from "@/server/auth/permissions";
import type { StaffUser } from "@/server/auth/session";
import { doctorLabel } from "@/server/clinical/format";
import { getDoctorsLite, getPlans, getServicesLite } from "@/server/clinical/queries";

export async function PlansTab({ patientId, user, creating }: { patientId: string; user: StaffUser; creating: boolean }) {
  const base = `/admin/patients/${patientId}?tab=plans`;
  const [plans, services, doctors] = await Promise.all([getPlans(patientId), creating ? getServicesLite() : [], creating && !user.doctor ? getDoctorsLite() : null]);
  const canBill = can(user.role, "billing");

  return (
    <div className="space-y-5">
      {creating ? (
        <Section title="New treatment plan" description="Costs are in rupees and default to the service price list.">
          <PlanBuilder patientId={patientId} services={services.map((s) => ({ id: s.id, name: s.name, price: s.price }))} doctors={doctors?.map((d) => ({ id: d.id, label: doctorLabel(d) })) ?? null} onCancelHref={base} />
        </Section>
      ) : (
        plans.length > 0 && (
          <div className="flex justify-end">
            <LinkButton href={`${base}&new=1`} size="sm" scroll={false}>
              <Plus className="size-4" aria-hidden />
              New plan
            </LinkButton>
          </div>
        )
      )}
      {plans.length === 0 && !creating ? (
        <EmptyState icon={<ClipboardList className="size-7" aria-hidden />} title="No treatment plans" action={<LinkButton href={`${base}&new=1`} size="sm" variant="secondary" scroll={false}>Create a plan</LinkButton>}>
          Lay out multi-sitting work like RCT, crowns and implants with costs, then bill items as they are done.
        </EmptyState>
      ) : (
        plans.map((p) => (
          <PlanCard
            key={p.id}
            patientId={patientId}
            canBill={canBill}
            plan={{
              id: p.id,
              title: p.title,
              notes: p.notes,
              status: p.status,
              doctor: p.doctor ? doctorLabel(p.doctor) : null,
              created: formatDate(p.createdAt),
              items: p.items.map((i) => ({ id: i.id, description: i.description, service: i.service?.name ?? null, tooth: i.tooth, sitting: i.sitting, cost: i.cost, status: i.status })),
            }}
          />
        ))
      )}
    </div>
  );
}
