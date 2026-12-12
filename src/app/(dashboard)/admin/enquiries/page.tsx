import type { Metadata } from "next";
import Link from "next/link";
import type { EnquiryStatus, Prisma } from "@prisma/client";
import { Inbox, MessageCircle, Phone, UserPlus, UserRound } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Select, Textarea } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { FilterBar, FilterTabs, Pagination } from "@/components/dashboard/business/filters";
import { FilterForm, SearchBox } from "@/components/dashboard/business/filter-form";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { PAGE_SIZE, hrefWith, pageOf, sp, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { cn, normalizePhone } from "@/lib/utils";
import { formatDateTime, relativeDays } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { convertEnquiryAction, setEnquiryStatusAction, updateEnquiryAction } from "@/server/admin/enquiry-actions";

export const metadata: Metadata = { title: "Enquiries" };

const TABS: { key: EnquiryStatus; label: string; tone: BadgeTone }[] = [
  { key: "NEW", label: "New", tone: "marigold" },
  { key: "CONTACTED", label: "Contacted", tone: "info" },
  { key: "CONVERTED", label: "Converted", tone: "success" },
  { key: "CLOSED", label: "Closed", tone: "neutral" },
];

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("enquiries");
  const params = await searchParams;
  const status = (TABS.find((t) => t.key === sp(params, "status"))?.key ?? "NEW") as EnquiryStatus;
  const q = sp(params, "q").trim();
  const page = pageOf(params);
  const search: Prisma.EnquiryWhereInput = q
    ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\D/g, "") || q } }, { message: { contains: q, mode: "insensitive" } }] }
    : {};
  const where = { ...search, status };

  const [items, total, counts] = await Promise.all([
    db.enquiry.findMany({ where, orderBy: { createdAt: status === "NEW" ? "asc" : "desc" }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    db.enquiry.count({ where }),
    db.enquiry.groupBy({ by: ["status"], where: search, _count: { _all: true } }),
  ]);
  const selectedId = sp(params, "id") || items[0]?.id;
  const selected = selectedId ? await db.enquiry.findUnique({ where: { id: selectedId } }) : null;
  const phone = selected ? normalizePhone(selected.phone) : null;
  const patientMatch = phone
    ? await db.patient.findFirst({ where: { phone, deletedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, patientCode: true, firstName: true, lastName: true } })
    : null;
  const countOf = (s: EnquiryStatus) => counts.find((c) => c.status === s)?._count._all ?? 0;

  return (
    <>
      <PageHeader title="Enquiries" description="Messages from the website contact form. Call back new enquiries the same day." />
      <FilterBar>
        <FilterTabs base="/admin/enquiries" params={{ q }} active={status} tabs={TABS.map((t) => ({ key: t.key, label: t.label, count: countOf(t.key) }))} />
        <FilterForm action="/admin/enquiries" clearHref={q ? hrefWith("/admin/enquiries", { status }) : undefined}>
          <input type="hidden" name="status" value={status} />
          <SearchBox defaultValue={q} placeholder="Name, phone or message" label="Search enquiries" />
        </FilterForm>
      </FilterBar>

      {items.length === 0 ? (
        <EmptyState icon={<Inbox className="size-8" aria-hidden />} title={q ? "No enquiries match your search" : status === "NEW" ? "You're all caught up" : `No ${TABS.find((t) => t.key === status)!.label.toLowerCase()} enquiries`}>
          {status === "NEW" && !q ? "New messages from the website's contact form land here." : "Try another tab or search."}
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <div>
            <ul className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
              {items.map((e) => {
                const active = e.id === selected?.id;
                return (
                  <li key={e.id} className="border-b border-line/70 last:border-0">
                    <Link
                      href={hrefWith("/admin/enquiries", params, { id: e.id, page: page === 1 ? null : page })}
                      aria-current={active ? "true" : undefined}
                      className={cn("block border-l-3 px-4 py-3 transition-colors", active ? "border-l-peacock bg-mist-2" : "border-l-transparent hover:bg-mist-2/60")}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium text-ink">{e.name}</span>
                        <span className="shrink-0 text-xs text-muted">{relativeDays(e.createdAt)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-muted">{e.subject || e.message}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} base="/admin/enquiries" params={params} />
          </div>

          {selected && (
            <article aria-labelledby="enq-name" className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <h2 id="enq-name" className="text-lg font-semibold">
                    {selected.name}
                  </h2>
                  <p className="tabular text-sm text-muted">
                    {formatDateTime(selected.createdAt)}, via {selected.source.replace(/-/g, " ")}
                  </p>
                </div>
                <Badge tone={TABS.find((t) => t.key === selected.status)?.tone}>{TABS.find((t) => t.key === selected.status)?.label}</Badge>
              </header>
              <div className="space-y-5 px-5 py-4">
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:+91${phone ?? selected.phone}`} className={buttonClass("secondary", "sm")}>
                    <Phone className="size-4" aria-hidden />
                    <span className="tabular">{selected.phone}</span>
                  </a>
                  {phone && (
                    <a href={`https://wa.me/91${phone}?text=${encodeURIComponent(`Hello ${selected.name.split(" ")[0]}, this is Narayani Dental Clinic replying to your enquiry.`)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
                      <MessageCircle className="size-4" aria-hidden />
                      WhatsApp
                    </a>
                  )}
                  {selected.email && (
                    <a href={`mailto:${selected.email}`} className={buttonClass("ghost", "sm")}>
                      {selected.email}
                    </a>
                  )}
                </div>

                <div>
                  {selected.subject && <p className="font-medium text-ink">{selected.subject}</p>}
                  <p className="mt-1 text-[0.95rem] leading-relaxed whitespace-pre-line text-ink-soft">{selected.message}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-mist-2 px-4 py-3 text-sm">
                  {patientMatch ? (
                    <>
                      <UserRound className="size-4 text-peacock" aria-hidden />
                      <span className="text-ink-soft">
                        Patient record:{" "}
                        <Link href={`/admin/patients/${patientMatch.id}`} className="font-medium text-peacock hover:underline">
                          {patientMatch.firstName} {patientMatch.lastName} ({patientMatch.patientCode})
                        </Link>
                      </span>
                    </>
                  ) : (
                    <span className="text-ink-soft">No patient record with this number yet.</span>
                  )}
                  <span className="ml-auto flex flex-wrap gap-2">
                    {selected.status === "NEW" && (
                      <ConfirmAction
                        action={setEnquiryStatusAction.bind(null, selected.id, "CONTACTED")}
                        label="Mark contacted"
                        title="Mark as contacted?"
                        body="Use this once you've called or messaged them back."
                        confirmLabel="Mark contacted"
                        confirmVariant="primary"
                      />
                    )}
                    {selected.status !== "CONVERTED" && (
                      <ConfirmAction
                        action={convertEnquiryAction.bind(null, selected.id)}
                        label={patientMatch ? "Link to patient" : "Convert to patient"}
                        icon={<UserPlus className="size-4" aria-hidden />}
                        variant="primary"
                        title={patientMatch ? "Link this enquiry to the patient?" : "Create a patient record?"}
                        body={
                          patientMatch
                            ? `${patientMatch.patientCode} already uses this number. If the first name matches, the enquiry is linked to that record; otherwise a separate patient record is created.`
                            : `A new patient record is created for ${selected.name} with ${selected.phone}. Complete their details from Patients.`
                        }
                        confirmLabel={patientMatch ? "Link patient" : "Create patient"}
                        confirmVariant="primary"
                      />
                    )}
                  </span>
                </div>

                <ActionForm key={selected.id} action={updateEnquiryAction.bind(null, selected.id)} className="space-y-4 border-t border-line pt-4">
                  <FormField name="notes" label="Follow-up notes" hint="Internal. Not shared with the patient.">
                    <Textarea name="notes" defaultValue={selected.notes ?? ""} rows={4} maxLength={4000} placeholder="Called at 11 am, will visit Saturday…" />
                  </FormField>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <FormField name="status" label="Status" className="w-48">
                      <Select name="status" defaultValue={selected.status}>
                        {TABS.map((t) => (
                          <option key={t.key} value={t.key}>
                            {t.label}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormActions>
                      <FormSubmit pendingLabel="Saving…">Save notes</FormSubmit>
                    </FormActions>
                  </div>
                </ActionForm>
              </div>
            </article>
          )}
        </div>
      )}
    </>
  );
}
