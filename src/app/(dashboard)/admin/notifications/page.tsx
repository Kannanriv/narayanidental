import type { Metadata } from "next";
import type { NotificationChannel, Prisma } from "@prisma/client";
import { MessageSquareText } from "lucide-react";
import { DataTable, PageHeader } from "@/components/dashboard/page-header";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { FilterBar, Pagination } from "@/components/dashboard/business/filters";
import { DateRangeInputs, FilterForm, FilterSelect } from "@/components/dashboard/business/filter-form";
import { SendMessageForm } from "@/components/dashboard/business/send-message-form";
import { PAGE_SIZE, pageOf, sp, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { maskPhone } from "@/lib/utils";
import { formatDate, formatTime } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { istRangeFilter } from "@/server/admin/billing";
import { searchPatientsLite } from "@/server/admin/billing-actions";
import { sendMessageAction } from "@/server/admin/notification-actions";

export const metadata: Metadata = { title: "Messages log" };

const TEMPLATE_LABEL: Record<string, string> = {
  OTP: "Login code",
  APPOINTMENT_REQUESTED: "Booking received",
  APPOINTMENT_CONFIRMED: "Booking confirmed",
  APPOINTMENT_RESCHEDULED: "Rescheduled",
  APPOINTMENT_CANCELLED: "Cancelled",
  REMINDER: "Reminder",
  PAYMENT_RECEIVED: "Payment receipt",
  PAYMENT_DUE: "Payment link",
  REVIEW_REQUEST: "Review request",
  RECALL: "Check-up recall",
  GENERAL: "Message from staff",
};
const STATUS_TONE: Record<string, BadgeTone> = { SENT: "success", LOGGED: "neutral", FAILED: "danger" };
const STATUS_LABEL: Record<string, string> = { SENT: "Sent", LOGGED: "Logged (dev)", FAILED: "Failed" };

function failedInLastDay() {
  return db.notification.count({ where: { status: "FAILED", createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
}

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("notifications");
  const params = await searchParams;
  const channel = sp(params, "channel");
  const status = sp(params, "status");
  const template = sp(params, "template");
  const from = sp(params, "from");
  const to = sp(params, "to");
  const page = pageOf(params);
  const range = istRangeFilter(from, to);
  const where: Prisma.NotificationWhereInput = {
    ...(channel === "SMS" || channel === "WHATSAPP" || channel === "EMAIL" ? { channel: channel as NotificationChannel } : {}),
    ...(status && status in STATUS_LABEL ? { status } : {}),
    ...(template && template in TEMPLATE_LABEL ? { template } : {}),
    ...(range ? { createdAt: range } : {}),
  };
  const [items, total, failedToday] = await Promise.all([
    db.notification.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    db.notification.count({ where }),
    failedInLastDay(),
  ]);
  const filtered = Boolean(channel || status || template || from || to);

  return (
    <>
      <PageHeader title="Messages log" description="Every SMS and WhatsApp sent to patients: booking updates, reminders, receipts and staff messages." />
      {failedToday > 0 && (
        <p role="alert" className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {failedToday} message{failedToday === 1 ? "" : "s"} failed in the last 24 hours. Check the error column, then the MSG91 settings.
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <FilterBar>
            <FilterForm action="/admin/notifications" clearHref={filtered ? "/admin/notifications" : undefined}>
              <FilterSelect name="channel" label="Channel" defaultValue={channel} options={[{ value: "", label: "All channels" }, { value: "SMS", label: "SMS" }, { value: "WHATSAPP", label: "WhatsApp" }]} />
              <FilterSelect name="status" label="Status" defaultValue={status} options={[{ value: "", label: "Any status" }, ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))]} />
              <FilterSelect name="template" label="Message type" defaultValue={template} options={[{ value: "", label: "All types" }, ...Object.entries(TEMPLATE_LABEL).map(([value, label]) => ({ value, label }))]} />
              <DateRangeInputs from={from} to={to} />
            </FilterForm>
          </FilterBar>
          {items.length === 0 ? (
            <EmptyState icon={<MessageSquareText className="size-8" aria-hidden />} title={filtered ? "No messages match these filters" : "No messages sent yet"}>
              Booking confirmations, reminders and receipts are logged here automatically.
            </EmptyState>
          ) : (
            <>
              <DataTable>
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Channel</th>
                    <th scope="col">To</th>
                    <th scope="col">Type</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((n) => (
                    <tr key={n.id}>
                      <td className="tabular whitespace-nowrap text-ink-soft">
                        {formatDate(n.createdAt)} <span className="text-muted">{formatTime(n.createdAt)}</span>
                      </td>
                      <td className="text-ink-soft">{n.channel === "WHATSAPP" ? "WhatsApp" : n.channel === "SMS" ? "SMS" : "Email"}</td>
                      <td className="tabular text-ink-soft">{maskPhone(n.to)}</td>
                      <td className="text-ink">{TEMPLATE_LABEL[n.template] ?? n.template}</td>
                      <td>
                        <Badge tone={STATUS_TONE[n.status] ?? "neutral"}>{STATUS_LABEL[n.status] ?? n.status}</Badge>
                        {n.error && (
                          <span className="mt-1 block max-w-xs truncate text-xs text-danger" title={n.error}>
                            {n.error}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <Pagination page={page} pageSize={PAGE_SIZE} total={total} base="/admin/notifications" params={params} />
            </>
          )}
        </div>
        <Card className="self-start xl:sticky xl:top-6">
          <CardHeader>
            <div>
              <CardTitle>Send a message</CardTitle>
              <p className="mt-0.5 text-sm text-muted">For one-off updates, like a delay or a change in timing.</p>
            </div>
          </CardHeader>
          <CardBody>
            <SendMessageForm action={sendMessageAction} search={searchPatientsLite} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
