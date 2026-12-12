import type { Metadata } from "next";
import type { Stat, WhyUsPoint } from "@prisma/client";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Input, Textarea } from "@/components/ui/form";
import { Dialog } from "@/components/dashboard/business/dialog";
import { ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { IconPicker, OrderButtons } from "@/components/dashboard/business/inputs";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { db } from "@/lib/db";
import { requireStaff } from "@/server/auth/session";
import { deleteStatAction, deleteWhyUsAction, moveStatAction, moveWhyUsAction, saveStatAction, saveWhyUsAction } from "@/server/admin/cms-actions";

export const metadata: Metadata = { title: "Why us & stats" };

function WhyUsForm({ point }: { point?: WhyUsPoint }) {
  return (
    <ActionForm action={saveWhyUsAction} className="space-y-4" resetOnSuccess={!point}>
      {point && <input type="hidden" name="id" value={point.id} />}
      <FormField name="title" label="Heading" required>
        <Input name="title" defaultValue={point?.title} maxLength={100} placeholder="Painless root canals" required />
      </FormField>
      <FormField name="description" label="Description" required>
        <Textarea name="description" defaultValue={point?.description} rows={3} maxLength={600} required />
      </FormField>
      <IconPicker defaultValue={point?.icon ?? "ShieldCheck"} />
      <FormActions>
        <FormSubmit pendingLabel="Saving…">{point ? "Save point" : "Add point"}</FormSubmit>
      </FormActions>
    </ActionForm>
  );
}

function StatForm({ stat }: { stat?: Stat }) {
  return (
    <ActionForm action={saveStatAction} className="space-y-4" resetOnSuccess={!stat}>
      {stat && <input type="hidden" name="id" value={stat.id} />}
      <div className="grid grid-cols-[8rem_1fr] gap-4">
        <FormField name="value" label="Figure" required>
          <Input name="value" defaultValue={stat?.value} maxLength={20} placeholder="15+" required />
        </FormField>
        <FormField name="label" label="Label" required>
          <Input name="label" defaultValue={stat?.label} maxLength={60} placeholder="Years of practice" required />
        </FormField>
      </div>
      <FormActions>
        <FormSubmit pendingLabel="Saving…">{stat ? "Save figure" : "Add figure"}</FormSubmit>
      </FormActions>
    </ActionForm>
  );
}

export default async function ContentPage() {
  await requireStaff("cms");
  const [points, stats] = await Promise.all([db.whyUsPoint.findMany({ orderBy: { order: "asc" } }), db.stat.findMany({ orderBy: { order: "asc" } })]);

  return (
    <>
      <PageHeader title="Why us & stats" description="The reasons to choose Narayani and the headline figures on the home and Why Narayani pages." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Why Narayani</CardTitle>
              <p className="mt-0.5 text-sm text-muted">Shown in this order. Four to six points read best.</p>
            </div>
            <Dialog triggerLabel="Add point" triggerIcon={<Plus className="size-4" aria-hidden />} title="Add a point" size="md">
              <WhyUsForm />
            </Dialog>
          </CardHeader>
          {points.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted">No points yet. Add what makes the clinic different, like sterilisation or specialist doctors.</p>
          ) : (
            <ol className="divide-y divide-line/70">
              {points.map((p, i) => (
                <li key={p.id} className="flex items-start gap-4 px-5 py-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-peacock/8 text-peacock">
                    <Icon name={p.icon} className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{p.title}</p>
                    <p className="mt-0.5 text-sm text-ink-soft">{p.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <OrderButtons label={p.title} up={i > 0 ? moveWhyUsAction.bind(null, p.id, "up") : undefined} down={i < points.length - 1 ? moveWhyUsAction.bind(null, p.id, "down") : undefined} />
                    <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Edit ${p.title}`} title="Edit point" size="md">
                      <WhyUsForm point={p} />
                    </Dialog>
                    <ConfirmAction
                      action={deleteWhyUsAction.bind(null, p.id)}
                      variant="ghost"
                      icon={<Trash2 className="size-4" aria-hidden />}
                      ariaLabel={`Delete ${p.title}`}
                      title={`Delete “${p.title}”?`}
                      body="It's removed from the website."
                      confirmLabel="Delete point"
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="self-start">
          <CardHeader>
            <div>
              <CardTitle>Headline figures</CardTitle>
              <p className="mt-0.5 text-sm text-muted">Keep them true and current.</p>
            </div>
            <Dialog triggerLabel="Add" triggerIcon={<Plus className="size-4" aria-hidden />} title="Add a figure" size="sm">
              <StatForm />
            </Dialog>
          </CardHeader>
          {stats.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted">No figures yet, e.g. 15+ years of practice.</p>
          ) : (
            <ul className="divide-y divide-line/70">
              {stats.map((s, i) => (
                <li key={s.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="tabular w-20 shrink-0 font-display text-xl font-semibold text-ink">{s.value}</span>
                  <span className="min-w-0 flex-1 text-sm text-ink-soft">{s.label}</span>
                  <OrderButtons label={s.label} up={i > 0 ? moveStatAction.bind(null, s.id, "up") : undefined} down={i < stats.length - 1 ? moveStatAction.bind(null, s.id, "down") : undefined} />
                  <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Edit ${s.label}`} title="Edit figure" size="sm">
                    <StatForm stat={s} />
                  </Dialog>
                  <ConfirmAction
                    action={deleteStatAction.bind(null, s.id)}
                    variant="ghost"
                    icon={<Trash2 className="size-4" aria-hidden />}
                    ariaLabel={`Delete ${s.label}`}
                    title="Delete this figure?"
                    confirmLabel="Delete figure"
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
