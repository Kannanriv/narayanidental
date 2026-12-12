import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import type { AppointmentStatus } from "@prisma/client";
import { DataTable, PageHeader } from "@/components/dashboard/page-header";
import { CalendarToolbar } from "@/components/dashboard/calendar/toolbar";
import { DayGrid, type GridColumn } from "@/components/dashboard/calendar/day-grid";
import { WeekView } from "@/components/dashboard/calendar/week-view";
import { PendingBanner } from "@/components/dashboard/calendar/pending-banner";
import { toCalItem } from "@/components/dashboard/calendar/items";
import { calendarHref, type CalendarParams } from "@/components/dashboard/calendar/url";
import { Pager } from "@/components/dashboard/clinical/bits";
import { LinkButton } from "@/components/ui/button";
import { APPOINTMENT_STATUS, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { addDays, formatDateStr, formatDay, formatTime, istDateStr, istMinutes, isValidDateStr } from "@/lib/time";
import { fullName } from "@/lib/utils";
import { requireStaff } from "@/server/auth/session";
import { doctorLabel, SOURCE_LABEL } from "@/server/clinical/format";
import { getChairs } from "@/server/clinical/queries";
import { weekDates, weekStart } from "@/server/dashboard/day-grid";
import { getAppointmentList, getAppointmentsBetween, getDoctorsForDay, getPendingRequests } from "@/server/dashboard/queries";
import { ALL_STATUSES, isAppointmentStatus } from "@/server/dashboard/status";

export const metadata: Metadata = { title: "Appointments" };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AppointmentsPage({ searchParams }: { searchParams: SP }) {
  await requireStaff("appointments");
  const sp = await searchParams;
  const today = istDateStr();
  const viewRaw = one(sp.view);
  const view = viewRaw === "week" || viewRaw === "list" ? viewRaw : "day";
  const date = isValidDateStr(one(sp.date)) ? one(sp.date) : today;
  const group = one(sp.group) === "chair" ? "chair" : "doctor";
  const doctor = one(sp.doctor) || null;
  const statusRaw = one(sp.status);
  const status: AppointmentStatus | null = isAppointmentStatus(statusRaw) ? statusRaw : null;
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const upcoming = one(sp.range) === "upcoming";
  const params: CalendarParams = { view, date, group, doctor, status, page };

  const step = view === "day" ? 1 : 7;
  const [{ doctors, holiday }, chairs, [pending, pendingTotal]] = await Promise.all([getDoctorsForDay(date), getChairs(), getPendingRequests(6)]);

  const title = view === "day" ? formatDateStr(date, true) : `Week of ${formatDateStr(weekStart(date))}`;

  return (
    <>
      <PageHeader
        title="Appointments"
        description={view === "list" && upcoming ? "Upcoming, next 60 days" : title}
        actions={
          <LinkButton href={`/admin/appointments/new?date=${date}`} size="sm">
            <CalendarPlus className="size-4" aria-hidden />
            New appointment
          </LinkButton>
        }
      />
      <PendingBanner items={pending} total={pendingTotal} />
      <CalendarToolbar
        params={params}
        prevDate={addDays(date, -step)}
        nextDate={addDays(date, step)}
        today={today}
        doctors={doctors.map((d) => ({ id: d.id, label: doctorLabel(d) }))}
        statuses={ALL_STATUSES.map((s) => ({ value: s, label: APPOINTMENT_STATUS[s].label }))}
      />
      {holiday && view === "day" && (
        <p className="mb-3 rounded-xl border border-warning/25 bg-warning/5 px-4 py-2 text-sm text-warning">Clinic holiday: {holiday.name}. Online booking is closed for this day.</p>
      )}

      {view === "day" && (await renderDay())}
      {view === "week" && (await renderWeek())}
      {view === "list" && (await renderList())}
    </>
  );

  async function renderDay() {
    const rows = await getAppointmentsBetween(date, addDays(date, 1), { doctorId: doctor, status });
    const items = rows.map(toCalItem);
    let columns: GridColumn[];
    if (group === "doctor") {
      const shown = doctor && doctor !== "none" ? doctors.filter((d) => d.id === doctor) : doctor === "none" ? [] : doctors;
      columns = shown.map((d) => ({
        key: d.id,
        label: doctorLabel(d),
        color: d.color,
        windows: holiday || d.leaves.length ? [] : d.schedules,
        offReason: holiday ? "Clinic holiday" : d.leaves.length ? `On leave${d.leaves[0].reason ? `: ${d.leaves[0].reason}` : ""}` : d.schedules.length === 0 ? "Not scheduled today" : undefined,
        items: items.filter((i) => i.doctorId === d.id),
      }));
      const unassigned = items.filter((i) => !i.doctorId || !shown.some((d) => d.id === i.doctorId));
      if (unassigned.length || doctor === "none") columns.push({ key: "none", label: "Unassigned", sublabel: "allocate a doctor", items: unassigned });
    } else {
      columns = chairs.map((c) => ({ key: c.id, label: c.name, items: items.filter((i) => i.chairId === c.id) }));
      const noChair = items.filter((i) => !i.chairId || !chairs.some((c) => c.id === i.chairId));
      if (noChair.length || columns.length === 0) columns.push({ key: "none", label: "No chair", sublabel: "allocate a chair", items: noChair });
    }
    return <DayGrid columns={columns} isToday={date === today} nowMin={istMinutes(new Date())} newHref={`/admin/appointments/new?date=${date}`} />;
  }

  async function renderWeek() {
    const dates = weekDates(date);
    const rows = await getAppointmentsBetween(dates[0], addDays(dates[6], 1), { doctorId: doctor, status });
    const items = rows.map(toCalItem);
    return (
      <WeekView
        days={dates.map((d) => ({ date: d, items: items.filter((i) => i.date === d) }))}
        today={today}
        dayHref={(d) => calendarHref(params, { view: "day", date: d, page: 1 })}
      />
    );
  }

  async function renderList() {
    const from = upcoming ? today : weekStart(date);
    const to = upcoming ? addDays(today, 60) : addDays(weekStart(date), 7);
    const pageSize = 30;
    const [rows, total] = await getAppointmentList(from, to, { doctorId: doctor, status }, page, pageSize);
    if (!rows.length)
      return (
        <EmptyState title="No appointments match these filters" action={<LinkButton href={`/admin/appointments/new?date=${date}`} size="sm" variant="secondary">New appointment</LinkButton>}>
          Try another week, or clear the doctor and status filters.
        </EmptyState>
      );
    return (
      <>
        <DataTable>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Patient</th>
              <th scope="col">Treatment</th>
              <th scope="col">Doctor</th>
              <th scope="col">Chair</th>
              <th scope="col">Source</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap tabular">
                  <Link href={`/admin/appointments/${a.id}`} className="font-medium text-ink hover:text-peacock">
                    {formatDay(a.startAt)}
                  </Link>
                  <span className="block text-xs text-muted">{formatTime(a.startAt)}</span>
                </td>
                <td>
                  <Link href={`/admin/patients/${a.patient.id}`} className="font-medium text-ink hover:text-peacock">
                    {fullName(a.patient)}
                  </Link>
                  <span className="block text-xs text-muted tabular">{a.patient.patientCode}</span>
                </td>
                <td>{a.service?.name ?? "Consultation"}</td>
                <td>
                  {a.doctor ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden className="size-2 rounded-full" style={{ background: a.doctor.color }} />
                      {doctorLabel(a.doctor)}
                    </span>
                  ) : (
                    <span className="text-muted">Unassigned</span>
                  )}
                </td>
                <td>{a.chair?.name ?? <span className="text-muted">None</span>}</td>
                <td className="text-muted">{SOURCE_LABEL[a.source]}</td>
                <td>
                  <span className="inline-flex items-center gap-1.5">
                    <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />
                    {a.tokenNumber && <span className="text-xs font-semibold text-ink tabular">#{a.tokenNumber}</span>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
        <Pager page={page} pageSize={pageSize} total={total} href={(p) => `${calendarHref(params, { page: p })}${upcoming ? "&range=upcoming" : ""}`} />
      </>
    );
  }
}
