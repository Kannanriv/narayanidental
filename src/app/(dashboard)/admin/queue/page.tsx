import type { Metadata } from "next";
import Link from "next/link";
import { Maximize2, Minimize2, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { AutoRefresh } from "@/components/dashboard/clinical/auto-refresh";
import { ArrivingList, QueueBoard } from "@/components/dashboard/clinical/queue-board";
import { LinkButton } from "@/components/ui/button";
import { formatDateLong, formatTime } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { getQueueBoard } from "@/server/dashboard/queries";

export const metadata: Metadata = { title: "Today's queue" };

export default async function QueuePage({ searchParams }: { searchParams: Promise<{ tv?: string }> }) {
  await requireStaff("appointments");
  const tv = (await searchParams).tv === "1";
  const now = new Date();
  const board = await getQueueBoard();

  if (tv)
    return (
      <div className="-mx-4 -my-6 min-h-dvh bg-[#f5f8f7] px-6 py-6 sm:-mx-6 lg:-mx-10 lg:-my-8 lg:px-10">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-semibold">Now serving</h1>
            <p className="mt-1 text-lg text-muted">{formatDateLong(now)}</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-display text-4xl font-semibold text-ink tabular">{formatTime(now)}</span>
            <Link href="/admin/queue" className="rounded-full p-2 text-muted hover:bg-white hover:text-ink" aria-label="Exit display mode">
              <Minimize2 className="size-5" aria-hidden />
            </Link>
          </div>
        </div>
        <QueueBoard board={board} tv now={now} />
        <AutoRefresh seconds={20} label={false} />
      </div>
    );

  return (
    <>
      <PageHeader
        title="Today's queue"
        description={formatDateLong(now)}
        actions={
          <>
            <AutoRefresh seconds={20} />
            <LinkButton href="/admin/queue?tv=1" size="sm" variant="secondary">
              <Maximize2 className="size-4" aria-hidden />
              Waiting-room display
            </LinkButton>
            <LinkButton href="/admin/appointments/new" size="sm">
              <UserPlus className="size-4" aria-hidden />
              Add walk-in
            </LinkButton>
          </>
        }
      />
      <QueueBoard board={board} tv={false} now={now} />
      <ArrivingList items={board.arriving} now={now} />
    </>
  );
}
