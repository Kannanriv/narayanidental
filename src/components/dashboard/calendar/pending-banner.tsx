import Link from "next/link";
import { Check, Inbox } from "lucide-react";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDay, formatTime } from "@/lib/time";
import { fullName } from "@/lib/utils";
import { quickStatusAction } from "@/server/dashboard/actions";
import type { ApptRow } from "@/server/dashboard/queries";

/** Requests from the website/portal waiting for the desk to confirm. */
export function PendingBanner({ items, total }: { items: ApptRow[]; total: number }) {
  if (!total) return null;
  return (
    <section aria-labelledby="pending-title" className="mb-5 overflow-hidden rounded-[var(--radius-card)] border border-marigold/40 bg-[#fffaf0]">
      <header className="flex items-center justify-between gap-3 px-4 py-2.5">
        <h2 id="pending-title" className="inline-flex items-center gap-2 font-sans text-sm font-semibold text-[#7a4d0c]">
          <Inbox className="size-4" aria-hidden />
          {total} {total === 1 ? "request needs" : "requests need"} confirmation
        </h2>
        {total > items.length && (
          <Link href="/admin/appointments?view=list&status=REQUESTED&range=upcoming" className="text-sm font-medium text-[#7a4d0c] underline-offset-2 hover:underline">
            See all
          </Link>
        )}
      </header>
      <ul className="divide-y divide-marigold/20 border-t border-marigold/25 bg-white/70">
        {items.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm">
            <span className="w-32 shrink-0 font-medium text-ink tabular">
              {formatDay(a.startAt)}, {formatTime(a.startAt)}
            </span>
            <Link href={`/admin/appointments/${a.id}`} className="min-w-0 flex-1 truncate hover:text-peacock">
              <span className="font-medium text-ink">{fullName(a.patient)}</span>
              <span className="text-muted">
                {" "}
                for {a.service?.name ?? "consultation"}
                {a.doctor ? ` with ${a.doctor.user.name}` : ", any doctor"}
              </span>
            </Link>
            <form action={quickStatusAction} className="shrink-0">
              <input type="hidden" name="appointmentId" value={a.id} />
              <input type="hidden" name="status" value="CONFIRMED" />
              <SubmitButton size="sm" variant="secondary" pendingLabel="Confirming" className="h-8">
                <Check className="size-4" aria-hidden />
                Confirm
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
