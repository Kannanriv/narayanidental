import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { InvoiceBuilder } from "@/components/dashboard/business/invoice-builder";
import { sp, type Params } from "@/components/dashboard/business/url";
import { requireStaff } from "@/server/auth/session";
import { billableServices, getBuilderPrefill } from "@/server/admin/billing";
import { createInvoiceAction, searchPatientsLite } from "@/server/admin/billing-actions";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("billing");
  const params = await searchParams;
  const appointmentId = sp(params, "appointmentId") || undefined;
  const patientId = sp(params, "patientId") || undefined;
  const planItemIds = sp(params, "planItems")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const [services, prefill] = await Promise.all([billableServices(), getBuilderPrefill({ appointmentId, patientId, planItemIds })]);

  return (
    <>
      <PageHeader
        back={{ href: "/admin/billing", label: "Invoices" }}
        title="New invoice"
        description="Prices are in rupees. GST is applied after the discount, line by line."
      />
      {(appointmentId || patientId) && !prefill && (
        <p role="alert" className="mb-4 rounded-xl border border-warning/25 bg-warning/5 px-4 py-3 text-sm text-warning">
          The linked appointment or patient wasn&apos;t found, so nothing was prefilled. Pick the patient below.
        </p>
      )}
      <InvoiceBuilder
        action={createInvoiceAction}
        search={searchPatientsLite}
        services={services.map((s) => ({ id: s.id, name: s.name, price: s.price, gstPercent: s.gstPercent, category: s.category?.name ?? null }))}
        initialPatient={prefill?.patient ?? null}
        initialLines={prefill?.lines ?? []}
        appointmentId={prefill?.appointmentId ?? null}
        appointmentLabel={prefill?.appointmentLabel ?? null}
      />
    </>
  );
}
