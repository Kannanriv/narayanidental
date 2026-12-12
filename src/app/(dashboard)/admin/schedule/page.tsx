import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { WeeklyScheduleEditor, type WeekState } from "@/components/dashboard/business/weekly-schedule";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { ToggleSwitch } from "@/components/dashboard/business/toggle-switch";
import { Dialog } from "@/components/dashboard/business/dialog";
import { sp, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { dateOnly, dateOnlyStr, formatDateStr, istDateStr, minutesToHHMM } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import {
  addHolidayAction,
  addLeaveAction,
  deleteHolidayAction,
  deleteLeaveAction,
  saveChairAction,
  saveWeeklyScheduleAction,
  setChairActiveAction,
} from "@/server/admin/schedule-actions";

export const metadata: Metadata = { title: "Schedules & leave" };

export default async function SchedulePage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("staff");
  const params = await searchParams;
  const today = istDateStr();
  const [doctors, holidays, chairs] = await Promise.all([
    db.doctor.findMany({
      where: { user: { active: true } },
      orderBy: [{ order: "asc" }],
      include: {
        user: { select: { name: true } },
        schedules: { orderBy: [{ weekday: "asc" }, { startMin: "asc" }] },
        leaves: { where: { toDate: { gte: dateOnly(today) } }, orderBy: { fromDate: "asc" } },
      },
    }),
    db.holiday.findMany({ where: { date: { gte: dateOnly(today) } }, orderBy: { date: "asc" } }),
    db.chair.findMany({ orderBy: { name: "asc" } }),
  ]);

  const current = doctors.find((d) => d.id === sp(params, "doctor")) ?? doctors[0];
  const week: WeekState = {};
  for (const s of current?.schedules ?? []) (week[s.weekday] ??= []).push({ start: minutesToHHMM(s.startMin), end: minutesToHHMM(s.endMin) });
  const weeklyMinutes = (current?.schedules ?? []).reduce((m, s) => m + s.endMin - s.startMin, 0);
  const allLeaves = doctors.flatMap((d) => d.leaves.map((l) => ({ ...l, doctorName: d.user.name })));

  return (
    <>
      <PageHeader title="Schedules & leave" description="Working hours drive the online booking slots. Leave and holidays block booking automatically." />

      {doctors.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="size-8" aria-hidden />}
          title="No active doctors"
          action={
            <LinkButton href="/admin/staff" size="sm">
              Add a doctor
            </LinkButton>
          }
        >
          Add a staff member with the Doctor role, then set their weekly hours here.
        </EmptyState>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Card>
            <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle>Weekly hours</CardTitle>
                <p className="mt-0.5 text-sm text-muted">
                  {current ? `${Math.round((weeklyMinutes / 60) * 10) / 10} hours a week for ${current.user.name}.` : null}
                </p>
              </div>
              <nav aria-label="Choose doctor" className="flex flex-wrap gap-1">
                {doctors.map((d) => (
                  <Link
                    key={d.id}
                    href={`/admin/schedule?doctor=${d.id}`}
                    aria-current={d.id === current?.id ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm",
                      d.id === current?.id ? "bg-ink font-semibold text-white" : "text-ink-soft ring-1 ring-line hover:bg-mist",
                    )}
                  >
                    <Avatar name={d.user.name} src={d.photoUrl} size={24} />
                    {d.user.name}
                  </Link>
                ))}
              </nav>
            </CardHeader>
            <CardBody>
              {current && (
                <WeeklyScheduleEditor
                  key={current.id}
                  action={saveWeeklyScheduleAction.bind(null, current.id)}
                  initial={week}
                  initialSlot={current.schedules[0]?.slotMinutes ?? 30}
                />
              )}
            </CardBody>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Doctor leave</CardTitle>
                <Dialog triggerLabel="Add leave" title="Add leave" size="sm">
                  <ActionForm action={addLeaveAction} className="space-y-4">
                    <FormField name="doctorId" label="Doctor" required>
                      <Select name="doctorId" defaultValue={current?.id}>
                        {doctors.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.user.name}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <div className="grid grid-cols-2 gap-3">
                      <FormField name="fromDate" label="First day" required>
                        <Input name="fromDate" type="date" min={today} defaultValue={today} required className="tabular" />
                      </FormField>
                      <FormField name="toDate" label="Last day">
                        <Input name="toDate" type="date" min={today} className="tabular" />
                      </FormField>
                    </div>
                    <FormField name="reason" label="Reason" hint="Internal only.">
                      <Input name="reason" maxLength={200} placeholder="Conference, personal…" />
                    </FormField>
                    <FormActions>
                      <FormSubmit pendingLabel="Adding…">Add leave</FormSubmit>
                    </FormActions>
                  </ActionForm>
                </Dialog>
              </CardHeader>
              {allLeaves.length === 0 ? (
                <CardBody>
                  <p className="text-sm text-muted">No upcoming leave.</p>
                </CardBody>
              ) : (
                <ul className="divide-y divide-line/70">
                  {allLeaves.map((l) => {
                    const from = dateOnlyStr(l.fromDate);
                    const to = dateOnlyStr(l.toDate);
                    return (
                      <li key={l.id} className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
                        <div>
                          <p className="font-medium text-ink">{l.doctorName}</p>
                          <p className="tabular text-ink-soft">{from === to ? formatDateStr(from) : `${formatDateStr(from)} to ${formatDateStr(to)}`}</p>
                          {l.reason && <p className="text-xs text-muted">{l.reason}</p>}
                        </div>
                        <ConfirmAction
                          action={deleteLeaveAction.bind(null, l.id)}
                          variant="ghost"
                          icon={<Trash2 className="size-4" aria-hidden />}
                          ariaLabel={`Remove leave for ${l.doctorName}`}
                          title="Remove this leave?"
                          body="The doctor becomes bookable again on these days."
                          confirmLabel="Remove leave"
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Clinic holidays</CardTitle>
                <Dialog triggerLabel="Add holiday" title="Add a clinic holiday" size="sm">
                  <ActionForm action={addHolidayAction} className="space-y-4">
                    <FormField name="date" label="Date" required>
                      <Input name="date" type="date" min={today} required className="tabular" />
                    </FormField>
                    <FormField name="name" label="Name" required>
                      <Input name="name" maxLength={80} placeholder="Pongal" required />
                    </FormField>
                    <FormActions>
                      <FormSubmit pendingLabel="Adding…">Add holiday</FormSubmit>
                    </FormActions>
                  </ActionForm>
                </Dialog>
              </CardHeader>
              {holidays.length === 0 ? (
                <CardBody>
                  <p className="text-sm text-muted">No upcoming holidays. The clinic is bookable every working day.</p>
                </CardBody>
              ) : (
                <ul className="divide-y divide-line/70">
                  {holidays.map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                      <span>
                        <span className="font-medium text-ink">{h.name}</span>
                        <span className="tabular ml-2 text-muted">{formatDateStr(dateOnlyStr(h.date))}</span>
                      </span>
                      <ConfirmAction
                        action={deleteHolidayAction.bind(null, h.id)}
                        variant="ghost"
                        icon={<Trash2 className="size-4" aria-hidden />}
                        ariaLabel={`Remove ${h.name}`}
                        title={`Remove ${h.name}?`}
                        body="Patients will be able to book on this day."
                        confirmLabel="Remove holiday"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Chairs</CardTitle>
                <Dialog triggerLabel="Add chair" title="Add a chair" size="sm">
                  <ActionForm action={saveChairAction.bind(null, null)} className="space-y-4">
                    <FormField name="name" label="Chair name" required>
                      <Input name="name" maxLength={40} placeholder={`Chair ${chairs.length + 1}`} required />
                    </FormField>
                    <FormActions>
                      <FormSubmit pendingLabel="Adding…">Add chair</FormSubmit>
                    </FormActions>
                  </ActionForm>
                </Dialog>
              </CardHeader>
              <ul className="divide-y divide-line/70">
                {chairs.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <span className={cn("font-medium", c.active ? "text-ink" : "text-muted")}>{c.name}</span>
                    <span className="flex items-center gap-2">
                      <ToggleSwitch size="sm" hideLabel label={`${c.name} in use`} checked={c.active} action={setChairActiveAction.bind(null, c.id)} />
                      <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Rename ${c.name}`} title="Rename chair" size="sm">
                        <ActionForm action={saveChairAction.bind(null, c.id)} className="space-y-4">
                          <FormField name="name" label="Chair name" required>
                            <Input name="name" defaultValue={c.name} maxLength={40} required />
                          </FormField>
                          <FormActions>
                            <FormSubmit pendingLabel="Saving…">Save name</FormSubmit>
                          </FormActions>
                        </ActionForm>
                      </Dialog>
                    </span>
                  </li>
                ))}
                {chairs.length === 0 && <li className="px-5 py-3 text-sm text-muted">No chairs yet. Add one so appointments can be allocated.</li>}
              </ul>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

