import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/ui/misc";
import { FilterBar, Pagination } from "@/components/dashboard/business/filters";
import { DateRangeInputs, FilterForm, FilterSelect, SearchBox } from "@/components/dashboard/business/filter-form";
import { PAGE_SIZE, pageOf, sp, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { formatDate, formatTime } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { istRangeFilter } from "@/server/admin/billing";

export const metadata: Metadata = { title: "Audit log" };

const PAGE = PAGE_SIZE * 2;

/** "invoice.payment_link" → "Invoice payment link" */
const humanise = (action: string) => {
  const s = action.replace(/[._]/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("audit");
  const params = await searchParams;
  const actor = sp(params, "actor");
  const entity = sp(params, "entity");
  const q = sp(params, "q").trim();
  const from = sp(params, "from");
  const to = sp(params, "to");
  const page = pageOf(params);
  const range = istRangeFilter(from, to);

  const where: Prisma.AuditLogWhereInput = {
    ...(actor === "system" ? { userId: null, actor: "system" } : actor === "patients" ? { actor: { startsWith: "patient:" } } : actor ? { userId: actor } : {}),
    ...(entity ? { entity } : {}),
    ...(q ? { OR: [{ action: { contains: q, mode: "insensitive" } }, { entityId: q }] } : {}),
    ...(range ? { createdAt: range } : {}),
  };

  const [items, total, users, entities] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE }),
    db.auditLog.count({ where }),
    db.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.auditLog.groupBy({ by: ["entity"], orderBy: { entity: "asc" } }),
  ]);
  const filtered = Boolean(actor || entity || q || from || to);

  return (
    <>
      <PageHeader title="Audit log" description="Who changed what, and when. Entries can't be edited or deleted." />
      <FilterBar>
        <FilterForm action="/admin/audit" clearHref={filtered ? "/admin/audit" : undefined}>
          <SearchBox defaultValue={q} placeholder="Action or record ID" label="Search actions" />
          <FilterSelect
            name="actor"
            label="Who"
            defaultValue={actor}
            options={[{ value: "", label: "Anyone" }, ...users.map((u) => ({ value: u.id, label: u.name })), { value: "patients", label: "Patients" }, { value: "system", label: "System" }]}
          />
          <FilterSelect name="entity" label="Record type" defaultValue={entity} options={[{ value: "", label: "All records" }, ...entities.map((e) => ({ value: e.entity, label: e.entity }))]} />
          <DateRangeInputs from={from} to={to} />
        </FilterForm>
      </FilterBar>

      {items.length === 0 ? (
        <EmptyState icon={<ShieldCheck className="size-8" aria-hidden />} title={filtered ? "No entries match these filters" : "Nothing recorded yet"}>
          Billing, clinical and settings changes are recorded here automatically.
        </EmptyState>
      ) : (
        <>
          <ol className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
            {items.map((a) => {
              const hasDetails = a.details !== null && a.details !== undefined && !(typeof a.details === "object" && Object.keys(a.details as object).length === 0);
              const row = (
                <div className="grid gap-x-4 gap-y-0.5 px-5 py-3 text-sm sm:grid-cols-[9.5rem_minmax(0,12rem)_minmax(0,1fr)_auto] sm:items-baseline">
                  <span className="tabular whitespace-nowrap text-muted">
                    {formatDate(a.createdAt)} {formatTime(a.createdAt)}
                  </span>
                  <span className="truncate font-medium text-ink">{a.actor.startsWith("patient:") ? "Patient" : a.actor}</span>
                  <span className="min-w-0 text-ink-soft">
                    {humanise(a.action)}
                    <span className="ml-2 text-xs text-muted">
                      {a.entity}
                      {a.entityId && <span className="tabular"> {a.entityId.slice(0, 12)}</span>}
                    </span>
                  </span>
                  {hasDetails && <span className="text-xs text-peacock group-open:hidden">Details</span>}
                </div>
              );
              return (
                <li key={a.id} className="border-b border-line/70 last:border-0">
                  {hasDetails ? (
                    <details className="group">
                      <summary className="cursor-pointer list-none hover:bg-mist-2/50">{row}</summary>
                      <pre className="mx-5 mb-3 overflow-x-auto rounded-lg bg-mist-2 px-4 py-3 text-xs leading-relaxed text-ink-soft">{JSON.stringify(a.details, null, 2)}</pre>
                    </details>
                  ) : (
                    row
                  )}
                </li>
              );
            })}
          </ol>
          <Pagination page={page} pageSize={PAGE} total={total} base="/admin/audit" params={params} />
        </>
      )}
    </>
  );
}
