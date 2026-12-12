import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarCheck2, CalendarDays, CheckCheck, DoorOpen, Hourglass, Inbox, IndianRupee, Play, UserPlus } from "lucide-react";
import { StatTile } from "@/components/dashboard/page-header";
import { Notice, Section, Skeleton } from "@/components/dashboard/clinical/bits";
import { AppointmentsChart } from "@/components/dashboard/overview/appointments-chart";
import { LinkButton } from "@/components/ui/button";
import { APPOINTMENT_STATUS, StatusBadge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDate, formatDateLong, formatDateStr, formatTime, istDateStr, istMinutes, relativeDays } from "@/lib/time";
import { cn, formatPaise, fullName } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { requireStaff, type StaffUser } from "@/server/auth/session";
import { doctorLabel } from "@/server/clinical/format";
import { quickStatusAction } from "@/server/dashboard/actions";
import {
  getFourteenDayLoad,
  getNewEnquiries,
  getOverdueInvoices,
  getOverviewStats,
  getPendingRequests,
  getTodaySchedule,
  type ApptRow,
} from "@/server/dashboard/queries";

export const metadata: Metadata = { title: "Overview" };

function greeting(now: Date) {
  const m = istMinutes(now);
  return m < 12 * 60 ? "Good morning" : m < 17 * 60 ? "Good afternoon" : "Good evening";
}

function firstName(user: StaffUser) {
  if (user.doctor) return user.name.toLowerCase().startsWith("dr") ? user.name : `${user.doctor.title} ${user.name}`;
  return user.name.split(" ")[0];
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireStaff("dashboard");
  const { denied } = await searchParams;
  const now = new Date();
  const seesAppointments = can(user.role, "appointments");

  return (
    <>
      {denied && <Notice tone="warning">You don&apos;t have access to that page. Ask the clinic administrator if you need it.</Notice>}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
            {greeting(now)}, {firstName(user)}
          </h1>
          <p className="mt-1 text-sm text-muted">{formatDateLong(now)}</p>
        </div>
        {seesAppointments && (
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/admin/queue" size="sm" variant="secondary">
              Open queue
            </LinkButton>
            <LinkButton href="/admin/appointments/new" size="sm">
              <UserPlus className="size-4" aria-hidden />
              Add walk-in
            </LinkButton>
          </div>
        )}
      </div>

      <Suspense fallback={<StatsSkeleton />}>
        <Stats user={user} />
      </Suspense>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {seesAppointments && (
            <Suspense fallback={<CardSkeleton rows={6} title="Today" />}>
              <TodaySchedule />
            </Suspense>
          )}
          <Suspense fallback={<CardSkeleton rows={4} title="Appointments, two weeks" />}>
            <LoadChart />
          </Suspense>
        </div>
        <Suspense fallback={<CardSkeleton rows={5} title="Needs attention" />}>
          <NeedsAttention user={user} />
        </Suspense>
      </div>
    </>
  );
}

async function Stats({ user }: { user: StaffUser }) {
  const billing = can(user.role, "billing");
  const s = await getOverviewStats({ billing });
  const icon = "size-4";
  return (
    <div className={cn("grid grid-cols-2 gap-3 md:grid-cols-3", billing ? "xl:grid-cols-6" : "xl:grid-cols-5")}>
      <StatTile label="Today's appointments" value={s.today} icon={<CalendarDays className={icon} aria-hidden />} hint={s.noShow ? `${s.noShow} no-show` : undefined} />
      <StatTile label="Waiting now" value={s.waiting} icon={<Hourglass className={icon} aria-hidden />} hint={s.inChair ? `${s.inChair} in the chair` : "Checked in, not yet seen"} />
      <StatTile label="Completed today" value={s.completed} icon={<CheckCheck className={icon} aria-hidden />} />
      <StatTile label="New patients" value={s.newPatients} icon={<UserPlus className={icon} aria-hidden />} hint="This month" />
      {s.collections && (
        <StatTile
          label="Collected today"
          value={formatPaise(s.collections.amount)}
          icon={<IndianRupee className={icon} aria-hidden />}
          hint={`${s.collections.count} ${s.collections.count === 1 ? "payment" : "payments"}`}
        />
      )}
      <StatTile
        label="Pending requests"
        value={s.pending}
        icon={<Inbox className={icon} aria-hidden />}
        hint={s.pending ? <Link href="/admin/appointments?view=list&status=REQUESTED&range=upcoming" className="text-peacock hover:underline">Review requests</Link> : "All confirmed"}
      />
    </div>
  );
}

function QuickAction({ a }: { a: ApptRow }) {
  const next =
    a.status === "CONFIRMED" || a.status === "REQUESTED"
      ? { to: "CHECKED_IN", label: "Check in", icon: <DoorOpen className="size-3.5" aria-hidden /> }
      : a.status === "CHECKED_IN" && a.doctorId
        ? { to: "IN_PROGRESS", label: "Call in", icon: <Play className="size-3.5" aria-hidden /> }
        : a.status === "IN_PROGRESS"
          ? { to: "COMPLETED", label: "Complete", icon: <CheckCheck className="size-3.5" aria-hidden /> }
          : null;
  if (!next) return null;
  return (
    <form action={quickStatusAction}>
      <input type="hidden" name="appointmentId" value={a.id} />
      <input type="hidden" name="status" value={next.to} />
      <SubmitButton size="sm" variant="secondary" className="h-8 px-3">
        {next.icon}
        {next.label}
      </SubmitButton>
    </form>
  );
}

async function TodaySchedule() {
  const rows = await getTodaySchedule();
  const now = new Date();
  const nextIdx = rows.findIndex((r) => r.endAt > now && ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"].includes(r.status));
  return (
    <Section
      title="Today"
      description={rows.length ? `${rows.length} on the schedule` : undefined}
      actions={
        <Link href="/admin/appointments" className="text-sm font-medium text-peacock hover:underline">
          Open calendar
        </Link>
      }
    >
      {rows.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="font-medium text-ink">No appointments today</p>
          <p className="mt-1 text-sm text-muted">Walk-ins can be added from the queue or the calendar.</p>
        </div>
      ) : (
        <ol className="max-h-[32rem] divide-y divide-line/70 overflow-y-auto">
          {rows.map((a, i) => (
            <li key={a.id} className={cn("flex items-center gap-3 px-5 py-2.5", i === nextIdx && "bg-mist-2/70")}>
              <span className={cn("w-[4.5rem] shrink-0 text-sm tabular", i === nextIdx ? "font-semibold text-ink" : "text-ink-soft")}>{formatTime(a.startAt)}</span>
              <span aria-hidden className="h-8 w-[3px] shrink-0 rounded-full" style={{ background: a.doctor?.color ?? "#dbe5e2" }} />
              <Link href={`/admin/appointments/${a.id}`} className="min-w-0 flex-1 group">
                <span className={cn("block truncate text-sm font-medium text-ink group-hover:text-peacock", a.status === "NO_SHOW" && "line-through")}>
                  {fullName(a.patient)}
                  {a.tokenNumber ? <span className="ml-1.5 text-xs font-semibold text-muted tabular">#{a.tokenNumber}</span> : null}
                </span>
                <span className="block truncate text-xs text-muted">
                  {a.service?.name ?? "Consultation"}
                  {a.doctor ? `, ${doctorLabel(a.doctor)}` : ", doctor not allocated"}
                </span>
              </Link>
              <span className="hidden sm:inline-flex">
                <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />
              </span>
              <QuickAction a={a} />
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

async function LoadChart() {
  const days = await getFourteenDayLoad();
  const today = istDateStr();
  const label = (d: string) => formatDateStr(d).replace(/^(\w+),\s*(\d+).*$/, "$1 $2");
  return (
    <Section title="Appointments, two weeks" description="Past 7 days and the week ahead">
      <div className="px-5 py-4">
        <AppointmentsChart data={days.map((d) => ({ ...d, label: label(d.date) }))} todayLabel={label(today)} />
      </div>
    </Section>
  );
}

async function NeedsAttention({ user }: { user: StaffUser }) {
  const billing = can(user.role, "billing");
  const enquiries = can(user.role, "enquiries");
  const appts = can(user.role, "appointments");
  const [[requests, reqTotal], overdue, enq] = await Promise.all([
    appts ? getPendingRequests(5) : Promise.resolve([[], 0] as [ApptRow[], number]),
    billing ? getOverdueInvoices(5) : null,
    enquiries ? getNewEnquiries(4) : null,
  ]);
  const nothing = !reqTotal && !(overdue && overdue[1]) && !(enq && enq[1]);

  return (
    <Section title="Needs attention">
      {nothing ? (
        <div className="flex items-center gap-3 px-5 py-8 text-sm text-muted">
          <CalendarCheck2 className="size-5 text-success" aria-hidden />
          You&apos;re all caught up.
        </div>
      ) : (
        <div className="divide-y divide-line">
          {reqTotal > 0 && (
            <Group title="Booking requests to approve" count={reqTotal} href="/admin/appointments?view=list&status=REQUESTED&range=upcoming">
              {requests.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-1.5">
                  <Link href={`/admin/appointments/${a.id}`} className="min-w-0 truncate text-sm hover:text-peacock">
                    <span className="font-medium text-ink">{fullName(a.patient)}</span>
                    <span className="text-muted"> {relativeDays(a.startAt).toLowerCase()}, {formatTime(a.startAt)}</span>
                  </Link>
                  <form action={quickStatusAction}>
                    <input type="hidden" name="appointmentId" value={a.id} />
                    <input type="hidden" name="status" value="CONFIRMED" />
                    <SubmitButton size="sm" variant="ghost" className="h-7 px-2.5 text-peacock">
                      Confirm
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </Group>
          )}
          {overdue && overdue[1] > 0 && (
            <Group title="Overdue invoices" count={overdue[1]} href="/admin/billing">
              {overdue[0].map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                  <Link href={`/admin/billing/${inv.id}`} className="min-w-0 truncate hover:text-peacock">
                    <span className="font-medium text-ink">{fullName(inv.patient)}</span>
                    <span className="text-muted tabular"> {inv.number}, {formatDate(inv.dueDate ?? inv.issuedAt)}</span>
                  </Link>
                  <span className="font-semibold text-danger tabular">{formatPaise(Math.max(0, inv.total - inv.amountPaid))}</span>
                </li>
              ))}
            </Group>
          )}
          {enq && enq[1] > 0 && (
            <Group title="New enquiries" count={enq[1]} href="/admin/enquiries">
              {enq[0].map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium text-ink">{e.name}</span>
                    {e.subject && <span className="text-muted"> about {e.subject.toLowerCase()}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{relativeDays(e.createdAt)}</span>
                </li>
              ))}
            </Group>
          )}
        </div>
      )}
    </Section>
  );
}

function Group({ title, count, href, children }: { title: string; count: number; href: string; children: React.ReactNode }) {
  return (
    <div className="px-5 py-3.5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="font-sans text-sm font-semibold text-ink">
          {title} <span className="ml-1 rounded-full bg-mist px-1.5 text-xs font-medium text-ink-soft tabular">{count}</span>
        </h3>
        <Link href={href} className="text-xs font-medium text-peacock hover:underline">
          View all
        </Link>
      </div>
      <ul>{children}</ul>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-busy="true" aria-label="Loading figures">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-soft">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-7 w-14" />
        </div>
      ))}
    </div>
  );
}

function CardSkeleton({ rows, title }: { rows: number; title: string }) {
  return (
    <Section title={title}>
      <div className="space-y-3 px-5 py-4" aria-busy="true">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    </Section>
  );
}
