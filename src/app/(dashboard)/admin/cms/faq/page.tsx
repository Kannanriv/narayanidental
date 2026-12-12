import type { Metadata } from "next";
import type { Faq } from "@prisma/client";
import { CircleHelp, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { FilterBar, FilterTabs } from "@/components/dashboard/business/filters";
import { Dialog } from "@/components/dashboard/business/dialog";
import { ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { ToggleSwitch } from "@/components/dashboard/business/toggle-switch";
import { OrderButtons } from "@/components/dashboard/business/inputs";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { sp, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { requireStaff } from "@/server/auth/session";
import { deleteFaqAction, moveFaqAction, saveFaqAction, setFaqPublishedAction } from "@/server/admin/cms-actions";

export const metadata: Metadata = { title: "FAQs" };

function FaqForm({ faq, services, defaultService }: { faq?: Faq; services: { id: string; name: string }[]; defaultService?: string }) {
  return (
    <ActionForm action={saveFaqAction} className="space-y-4" resetOnSuccess={!faq}>
      {faq && <input type="hidden" name="id" value={faq.id} />}
      <FormField name="question" label="Question" required>
        <Input name="question" defaultValue={faq?.question} maxLength={300} placeholder="Does a root canal hurt?" required />
      </FormField>
      <FormField name="answer" label="Answer" required hint="Plain, reassuring language. Blank lines start new paragraphs.">
        <Textarea name="answer" defaultValue={faq?.answer} rows={6} maxLength={3000} required />
      </FormField>
      <FormField name="serviceId" label="Show on treatment page" hint="General questions appear on the FAQ page only.">
        <Select name="serviceId" defaultValue={faq?.serviceId ?? defaultService ?? ""}>
          <option value="">General question</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </FormField>
      <Checkbox name="published" defaultChecked={faq?.published ?? true} label="Published" />
      <FormActions>
        <FormSubmit pendingLabel="Saving…">{faq ? "Save question" : "Add question"}</FormSubmit>
      </FormActions>
    </ActionForm>
  );
}

export default async function FaqPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("cms");
  const params = await searchParams;
  const [all, services] = await Promise.all([
    db.faq.findMany({ orderBy: { order: "asc" }, include: { service: { select: { name: true } } } }),
    db.service.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const filter = sp(params, "service");
  const faqs = filter === "general" ? all.filter((f) => !f.serviceId) : filter ? all.filter((f) => f.serviceId === filter) : all;
  const used = services.filter((s) => all.some((f) => f.serviceId === s.id));

  return (
    <>
      <PageHeader
        title="FAQs"
        description="Answers shown on the FAQ page and on each treatment's page."
        actions={
          <Dialog triggerLabel="Add question" triggerVariant="primary" triggerIcon={<Plus className="size-4" aria-hidden />} title="Add a question" size="md">
            <FaqForm services={services} defaultService={filter && filter !== "general" ? filter : undefined} />
          </Dialog>
        }
      />
      <FilterBar>
        <FilterTabs
          base="/admin/cms/faq"
          params={{}}
          param="service"
          label="Filter by treatment"
          active={filter}
          tabs={[
            { key: "", label: "All", count: all.length },
            { key: "general", label: "General", count: all.filter((f) => !f.serviceId).length },
            ...used.map((s) => ({ key: s.id, label: s.name, count: all.filter((f) => f.serviceId === s.id).length })),
          ]}
        />
      </FilterBar>
      {faqs.length === 0 ? (
        <EmptyState icon={<CircleHelp className="size-8" aria-hidden />} title="No questions here yet">
          Add the questions the front desk hears every day. It saves calls.
        </EmptyState>
      ) : (
        <ol className="space-y-2">
          {faqs.map((f) => {
            const i = all.findIndex((x) => x.id === f.id);
            return (
              <li key={f.id} className={cn("rounded-[var(--radius-card)] border border-line bg-white shadow-soft", !f.published && "bg-white/60")}>
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <p className={cn("font-medium", f.published ? "text-ink" : "text-muted")}>{f.question}</p>
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        {f.service ? <Badge tone="peacock">{f.service.name}</Badge> : <Badge>General</Badge>}
                        {!f.published && <Badge tone="warning">Hidden</Badge>}
                      </p>
                    </div>
                    <span className="mt-1 text-xs text-muted group-open:hidden">Show answer</span>
                    <span className="mt-1 hidden text-xs text-muted group-open:inline">Hide answer</span>
                  </summary>
                  <p className="px-5 pb-4 text-sm leading-relaxed whitespace-pre-line text-ink-soft">{f.answer}</p>
                </details>
                <div className="flex items-center justify-between gap-2 border-t border-line/70 px-5 py-2">
                  <ToggleSwitch size="sm" label="Published" checked={f.published} action={setFaqPublishedAction.bind(null, f.id)} />
                  <div className="flex items-center">
                    <OrderButtons label={f.question} up={i > 0 ? moveFaqAction.bind(null, f.id, "up") : undefined} down={i < all.length - 1 ? moveFaqAction.bind(null, f.id, "down") : undefined} />
                    <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Edit: ${f.question}`} title="Edit question" size="md">
                      <FaqForm faq={f} services={services} />
                    </Dialog>
                    <ConfirmAction
                      action={deleteFaqAction.bind(null, f.id)}
                      variant="ghost"
                      icon={<Trash2 className="size-4" aria-hidden />}
                      ariaLabel={`Delete: ${f.question}`}
                      title="Delete this question?"
                      body="Hide it instead if you might want it back."
                      confirmLabel="Delete question"
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
