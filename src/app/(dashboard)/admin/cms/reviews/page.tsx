import type { Metadata } from "next";
import type { ReviewStatus } from "@prisma/client";
import { Check, EyeOff, MessageSquareReply, Plus, Star, Trash2, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, Stars } from "@/components/ui/misc";
import { FilterBar, FilterTabs, Pagination } from "@/components/dashboard/business/filters";
import { Dialog } from "@/components/dashboard/business/dialog";
import { ActionButton, ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { ToggleSwitch } from "@/components/dashboard/business/toggle-switch";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { PAGE_SIZE, pageOf, sp, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { formatDate, istDateStr } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { deleteReviewAction, importReviewAction, replyReviewAction, setReviewFeaturedAction, setReviewStatusAction } from "@/server/admin/cms-actions";

export const metadata: Metadata = { title: "Reviews" };

const TABS: { key: ReviewStatus; label: string }[] = [
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "HIDDEN", label: "Hidden" },
];
const SOURCE_LABEL: Record<string, string> = { PORTAL: "Patient portal", GOOGLE: "Google", JUSTDIAL: "Justdial", PRACTO: "Practo", MANUAL: "Added by clinic" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("cms");
  const params = await searchParams;
  const status = (TABS.find((t) => t.key === sp(params, "status"))?.key ?? "PENDING") as ReviewStatus;
  const page = pageOf(params);
  const [items, total, counts, agg, services] = await Promise.all([
    db.review.findMany({
      where: { status },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { service: { select: { name: true } }, patient: { select: { patientCode: true } } },
    }),
    db.review.count({ where: { status } }),
    db.review.groupBy({ by: ["status"], _count: { _all: true } }),
    db.review.aggregate({ where: { status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } }),
    db.service.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const featuredCount = await db.review.count({ where: { status: "APPROVED", featured: true } });
  const avg = agg._avg.rating ?? 0;

  return (
    <>
      <PageHeader
        title="Reviews"
        description="Approve patient reviews before they appear on the website. Feature the best ones on the home page."
        actions={
          <Dialog triggerLabel="Add a review" triggerVariant="primary" triggerIcon={<Plus className="size-4" aria-hidden />} title="Add a review from elsewhere" description="Copy a review from Google, Justdial or Practo. It shows its source on the website." side size="md">
            <ActionForm action={importReviewAction} className="space-y-4" resetOnSuccess>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField name="source" label="Source" required>
                  <Select name="source" defaultValue="GOOGLE">
                    <option value="GOOGLE">Google</option>
                    <option value="JUSTDIAL">Justdial</option>
                    <option value="PRACTO">Practo</option>
                    <option value="MANUAL">Other (added by clinic)</option>
                  </Select>
                </FormField>
                <FormField name="rating" label="Rating" required>
                  <Select name="rating" defaultValue="5">
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} {r === 1 ? "star" : "stars"}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField name="authorName" label="Reviewer's name" required>
                  <Input name="authorName" maxLength={80} required />
                </FormField>
                <FormField name="authorMeta" label="About the reviewer" hint="e.g. Hosur, implant patient">
                  <Input name="authorMeta" maxLength={120} />
                </FormField>
              </div>
              <FormField name="title" label="Headline">
                <Input name="title" maxLength={120} />
              </FormField>
              <FormField name="text" label="Review text" required>
                <Textarea name="text" rows={5} maxLength={3000} required />
              </FormField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField name="serviceId" label="Treatment">
                  <Select name="serviceId" defaultValue="">
                    <option value="">Not specific</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField name="date" label="Date posted">
                  <Input name="date" type="date" max={istDateStr()} className="tabular" />
                </FormField>
              </div>
              <Checkbox name="publish" defaultChecked label="Publish straight away" />
              <FormActions>
                <FormSubmit pendingLabel="Adding…">Add review</FormSubmit>
              </FormActions>
            </ActionForm>
          </Dialog>
        }
      />

      <section aria-label="Rating summary" className="mb-5 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-[var(--radius-card)] border border-line bg-white px-5 py-4 shadow-soft">
        <div className="flex items-center gap-3">
          <span className="tabular font-display text-3xl font-semibold text-ink">{avg ? avg.toFixed(1) : "–"}</span>
          <div>
            <Stars rating={avg} size={16} />
            <p className="tabular text-sm text-muted">{agg._count._all} published reviews</p>
          </div>
        </div>
        <p className="text-sm text-muted">
          <span className="tabular font-medium text-ink">{featuredCount}</span> featured on the home page
        </p>
      </section>

      <FilterBar>
        <FilterTabs base="/admin/cms/reviews" params={{}} active={status} tabs={TABS.map((t) => ({ key: t.key, label: t.label, count: counts.find((c) => c.status === t.key)?._count._all ?? 0 }))} />
      </FilterBar>

      {items.length === 0 ? (
        <EmptyState icon={<Star className="size-8" aria-hidden />} title={status === "PENDING" ? "No reviews waiting" : `No ${status.toLowerCase()} reviews`}>
          {status === "PENDING" ? "Reviews patients submit from the portal wait here for approval." : "Reviews you approve or hide appear here."}
        </EmptyState>
      ) : (
        <>
          <ul className="space-y-3">
            {items.map((r) => (
              <li key={r.id} className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Stars rating={r.rating} size={15} />
                      <span className="font-medium text-ink">{r.authorName}</span>
                      {r.authorMeta && <span className="text-sm text-muted">{r.authorMeta}</span>}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <Badge tone={r.source === "PORTAL" ? "peacock" : "neutral"}>{SOURCE_LABEL[r.source]}</Badge>
                      {r.verified && <Badge tone="success">Verified patient</Badge>}
                      {r.featured && <Badge tone="marigold">Featured</Badge>}
                      <span className="tabular">{formatDate(r.createdAt)}</span>
                      {r.service && <span>{r.service.name}</span>}
                      {r.patient && <span className="tabular">{r.patient.patientCode}</span>}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {r.status === "APPROVED" && (
                      <ToggleSwitch size="sm" label="Feature" checked={r.featured} action={setReviewFeaturedAction.bind(null, r.id)} />
                    )}
                    {r.status !== "APPROVED" && (
                      <ActionButton action={setReviewStatusAction.bind(null, r.id, "APPROVED")} variant="primary">
                        <Check className="size-4" aria-hidden />
                        Approve
                      </ActionButton>
                    )}
                    {r.status !== "HIDDEN" && (
                      <ActionButton action={setReviewStatusAction.bind(null, r.id, "HIDDEN")}>
                        <EyeOff className="size-4" aria-hidden />
                        Hide
                      </ActionButton>
                    )}
                    {r.status === "HIDDEN" && (
                      <ActionButton action={setReviewStatusAction.bind(null, r.id, "PENDING")} variant="ghost">
                        <Undo2 className="size-4" aria-hidden />
                        Back to pending
                      </ActionButton>
                    )}
                    <Dialog triggerVariant="ghost" triggerIcon={<MessageSquareReply className="size-4" aria-hidden />} triggerAriaLabel={`Reply to ${r.authorName}`} title={`Reply to ${r.authorName}`} description="Shown under the review on the website." size="md">
                      <ActionForm action={replyReviewAction.bind(null, r.id)} className="space-y-4">
                        <FormField name="reply" label="Clinic's reply" hint="Leave empty to remove the reply.">
                          <Textarea name="reply" defaultValue={r.reply ?? ""} rows={4} maxLength={1500} />
                        </FormField>
                        <FormActions>
                          <FormSubmit pendingLabel="Saving…">Save reply</FormSubmit>
                        </FormActions>
                      </ActionForm>
                    </Dialog>
                    {r.source !== "PORTAL" && (
                      <ConfirmAction
                        action={deleteReviewAction.bind(null, r.id)}
                        variant="ghost"
                        icon={<Trash2 className="size-4" aria-hidden />}
                        ariaLabel={`Delete review by ${r.authorName}`}
                        title="Delete this review?"
                        body="It's removed permanently. Hide it instead if you might want it back."
                        confirmLabel="Delete review"
                      />
                    )}
                  </div>
                </div>
                {r.title && <p className="mt-3 font-medium text-ink">{r.title}</p>}
                <p className="mt-1 max-w-3xl text-[0.95rem] leading-relaxed whitespace-pre-line text-ink-soft">{r.text}</p>
                {r.reply && (
                  <div className="mt-3 max-w-3xl rounded-xl border-l-3 border-peacock bg-mist-2 px-4 py-2.5 text-sm text-ink-soft">
                    <p className="text-xs font-semibold text-peacock">Clinic&apos;s reply</p>
                    <p className="mt-0.5 whitespace-pre-line">{r.reply}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={page} pageSize={PAGE_SIZE} total={total} base="/admin/cms/reviews" params={params} />
        </>
      )}
    </>
  );
}
