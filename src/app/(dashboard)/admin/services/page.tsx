import type { Metadata } from "next";
import { Pencil, Plus, Stethoscope } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { Dialog } from "@/components/dashboard/business/dialog";
import { ToggleSwitch } from "@/components/dashboard/business/toggle-switch";
import { OrderButtons } from "@/components/dashboard/business/inputs";
import { ServiceForm } from "@/components/dashboard/business/service-form";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { db } from "@/lib/db";
import { cn, formatINR } from "@/lib/utils";
import { requireStaff } from "@/server/auth/session";
import { moveCategoryAction, moveServiceAction, renameCategoryAction, setServiceFlagAction } from "@/server/admin/services-actions";

export const metadata: Metadata = { title: "Services & pricing" };

export default async function ServicesPage() {
  await requireStaff("services");
  const [categories, services] = await Promise.all([
    db.serviceCategory.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }] }),
    db.service.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }] }),
  ]);
  const catOptions = categories.map((c) => ({ id: c.id, name: c.name }));
  const groups = [
    ...categories.map((c) => ({ category: c, items: services.filter((s) => s.categoryId === c.id) })),
    { category: null, items: services.filter((s) => !s.categoryId) },
  ].filter((g) => g.category || g.items.length);

  return (
    <>
      <PageHeader
        title="Services & pricing"
        description={`${services.filter((s) => s.active).length} active services. Changes show on the website straight away.`}
        actions={
          <Dialog triggerLabel="Add service" triggerVariant="primary" triggerIcon={<Plus className="size-4" aria-hidden />} title="Add a service" side size="lg">
            <ServiceForm categories={catOptions} />
          </Dialog>
        }
      />

      {services.length === 0 && (
        <EmptyState icon={<Stethoscope className="size-8" aria-hidden />} title="No services yet">
          Add your treatments with prices so they can be booked online and billed at the desk.
        </EmptyState>
      )}

      <div className="space-y-6">
        {groups.map((g, gi) => (
          <section key={g.category?.id ?? "none"} aria-labelledby={`cat-${g.category?.id ?? "none"}`} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
            <header className="flex items-center justify-between gap-3 border-b border-line bg-mist-2/50 px-5 py-3">
              <div className="flex items-center gap-2">
                <h2 id={`cat-${g.category?.id ?? "none"}`} className="text-base font-semibold">
                  {g.category?.name ?? "Uncategorised"}
                </h2>
                <span className="tabular text-sm text-muted">{g.items.length}</span>
              </div>
              {g.category && (
                <div className="flex items-center gap-1">
                  <OrderButtons
                    label={g.category.name}
                    up={gi > 0 ? moveCategoryAction.bind(null, g.category.id, "up") : undefined}
                    down={gi < categories.length - 1 ? moveCategoryAction.bind(null, g.category.id, "down") : undefined}
                  />
                  <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Rename ${g.category.name}`} title="Rename category" size="sm">
                    <ActionForm action={renameCategoryAction.bind(null, g.category.id)} className="space-y-4">
                      <FormField name="name" label="Category name" required>
                        <Input name="name" defaultValue={g.category.name} maxLength={60} required />
                      </FormField>
                      <FormActions>
                        <FormSubmit pendingLabel="Saving…">Save name</FormSubmit>
                      </FormActions>
                    </ActionForm>
                  </Dialog>
                </div>
              )}
            </header>
            {g.items.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">No services in this category yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="text-left text-xs text-muted">
                    <tr className="border-b border-line">
                      <th scope="col" className="w-16 px-3 py-2 font-semibold">
                        <span className="sr-only">Order</span>
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold">
                        Service
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">
                        Duration
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">
                        Price
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold">
                        Active
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold">
                        Website
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold">
                        Bookable
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold">
                        Featured
                      </th>
                      <th scope="col" className="w-12 px-3 py-2">
                        <span className="sr-only">Edit</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((s, i) => (
                      <tr key={s.id} className={cn("border-b border-line/70 last:border-0 hover:bg-mist-2/40", !s.active && "text-muted")}>
                        <td className="px-3 py-2.5">
                          <OrderButtons
                            label={s.name}
                            up={i > 0 ? moveServiceAction.bind(null, s.id, "up") : undefined}
                            down={i < g.items.length - 1 ? moveServiceAction.bind(null, s.id, "down") : undefined}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-3">
                            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", s.active ? "bg-peacock/8 text-peacock" : "bg-mist-2 text-muted")}>
                              <Icon name={s.icon} className="size-4.5" />
                            </span>
                            <div className="min-w-0">
                              <p className={cn("font-medium", s.active ? "text-ink" : "text-muted line-through decoration-line")}>{s.name}</p>
                              <p className="truncate text-xs text-muted">/services/{s.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="tabular px-3 py-2.5 text-right whitespace-nowrap">{s.durationMins} min</td>
                        <td className="tabular px-3 py-2.5 text-right whitespace-nowrap">
                          <span className="text-ink">{formatINR(s.price)}</span>
                          {s.priceFrom > 0 && s.priceFrom !== s.price && <span className="block text-xs text-muted">from {formatINR(s.priceFrom)}</span>}
                          {s.gstPercent > 0 && <span className="block text-xs text-muted">+{s.gstPercent}% GST</span>}
                        </td>
                        <td className="px-3 py-2.5">
                          <ToggleSwitch size="sm" hideLabel label={`${s.name} active`} checked={s.active} action={setServiceFlagAction.bind(null, s.id, "active")} />
                        </td>
                        <td className="px-3 py-2.5">
                          <ToggleSwitch size="sm" hideLabel label={`Show ${s.name} on website`} checked={s.showOnWebsite} action={setServiceFlagAction.bind(null, s.id, "showOnWebsite")} />
                        </td>
                        <td className="px-3 py-2.5">
                          <ToggleSwitch size="sm" hideLabel label={`${s.name} bookable online`} checked={s.bookable} action={setServiceFlagAction.bind(null, s.id, "bookable")} />
                        </td>
                        <td className="px-3 py-2.5">
                          <ToggleSwitch size="sm" hideLabel label={`Feature ${s.name}`} checked={s.featured} action={setServiceFlagAction.bind(null, s.id, "featured")} />
                        </td>
                        <td className="px-3 py-2.5">
                          <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Edit ${s.name}`} title={`Edit ${s.name}`} side size="lg">
                            <ServiceForm service={s} categories={catOptions} />
                          </Dialog>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
