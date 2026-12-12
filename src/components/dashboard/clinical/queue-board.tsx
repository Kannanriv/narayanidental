import Link from "next/link";
import { ArrowRight, CheckCheck, DoorOpen, Play } from "lucide-react";
import type { ReactNode } from "react";
import { APPOINTMENT_STATUS, StatusBadge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatTime } from "@/lib/time";
import { cn, fullName } from "@/lib/utils";
import { doctorLabel } from "@/server/clinical/format";
import { quickStatusAction } from "@/server/dashboard/actions";
import type { ApptRow } from "@/server/dashboard/queries";

function minutesSince(d: Date | null, now: Date) {
  if (!d) return null;
  return Math.max(0, Math.round((now.getTime() - d.getTime()) / 60_000));
}

/** Arch-topped token tile: the console's signature mark. */
function Token({ n, tv, tone }: { n: number | null; tv: boolean; tone: "wait" | "chair" | "done" }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-[999px_999px_0.6rem_0.6rem] font-display font-bold tabular",
        tv ? "h-24 w-20 text-5xl" : "h-14 w-12 text-2xl",
        tone === "wait" && "bg-ink text-white",
        tone === "chair" && "bg-marigold text-ink",
        tone === "done" && "bg-mist text-peacock",
      )}
      aria-label={n ? `Token ${n}` : "No token"}
    >
      {n ?? "–"}
    </span>
  );
}

function Move({ id, to, label, icon, variant = "secondary" }: { id: string; to: string; label: string; icon: ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <form action={quickStatusAction}>
      <input type="hidden" name="appointmentId" value={id} />
      <input type="hidden" name="status" value={to} />
      <SubmitButton size="sm" variant={variant} className="h-8 px-3">
        {icon}
        {label}
      </SubmitButton>
    </form>
  );
}

function Column({ title, count, children, tv, accent }: { title: string; count: number; children: ReactNode; tv: boolean; accent: string }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className={cn("flex items-center gap-2 font-sans font-semibold text-ink", tv ? "text-2xl" : "text-[0.95rem]")}>
          <span aria-hidden className={cn("size-2.5 rounded-full", accent)} />
          {title}
        </h2>
        <span className={cn("font-display font-semibold text-muted tabular", tv ? "text-2xl" : "text-sm")}>{count}</span>
      </header>
      <ol className="flex-1 divide-y divide-line/70">{children}</ol>
    </section>
  );
}

export function QueueBoard({ board, tv, now }: { board: { waiting: ApptRow[]; inChair: ApptRow[]; done: ApptRow[] }; tv: boolean; now: Date }) {
  const empty = (text: string) => <li className={cn("px-4 py-8 text-center text-muted", tv ? "text-xl" : "text-sm")}>{text}</li>;
  const name = (a: ApptRow) => (tv ? `${a.patient.firstName} ${a.patient.lastName ? `${a.patient.lastName[0]}.` : ""}` : fullName(a.patient));

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Column title="Waiting" count={board.waiting.length} tv={tv} accent="bg-ink">
        {board.waiting.length === 0 && empty("Nobody waiting")}
        {board.waiting.map((a, i) => {
          const wait = minutesSince(a.checkedInAt, now);
          return (
            <li key={a.id} className={cn("flex items-center gap-3 px-4", tv ? "py-4" : "py-3", i === 0 && "bg-mist-2/60")}>
              <Token n={a.tokenNumber} tv={tv} tone="wait" />
              <div className="min-w-0 flex-1">
                {tv ? (
                  <p className="truncate text-2xl font-semibold text-ink">{name(a)}</p>
                ) : (
                  <Link href={`/admin/appointments/${a.id}`} className="block truncate font-semibold text-ink hover:text-peacock">
                    {name(a)}
                  </Link>
                )}
                <p className={cn("truncate text-muted", tv ? "text-lg" : "text-xs")}>
                  {a.doctor ? doctorLabel(a.doctor) : "Doctor to be allocated"}
                  {wait !== null && <span className={cn("tabular", wait >= 30 && "font-semibold text-warning")}>, waiting {wait} min</span>}
                </p>
                {!tv && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {a.doctorId ? (
                      <Move id={a.id} to="IN_PROGRESS" label="Call in" icon={<Play className="size-3.5" aria-hidden />} variant={i === 0 ? "primary" : "secondary"} />
                    ) : (
                      <Link href={`/admin/appointments/${a.id}`} className="inline-flex h-8 items-center rounded-full px-3 text-sm font-medium text-warning ring-1 ring-warning/30 hover:bg-warning/5">
                        Allocate doctor
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </Column>

      <Column title="In chair" count={board.inChair.length} tv={tv} accent="bg-marigold">
        {board.inChair.length === 0 && empty("No one in the chair")}
        {board.inChair.map((a) => (
          <li key={a.id} className={cn("flex items-center gap-3 px-4", tv ? "py-4" : "py-3")}>
            <Token n={a.tokenNumber} tv={tv} tone="chair" />
            <div className="min-w-0 flex-1">
              {tv ? (
                <p className="truncate text-2xl font-semibold text-ink">{name(a)}</p>
              ) : (
                <Link href={`/admin/appointments/${a.id}`} className="block truncate font-semibold text-ink hover:text-peacock">
                  {name(a)}
                </Link>
              )}
              <p className={cn("truncate text-muted", tv ? "text-lg" : "text-xs")}>
                {[a.chair?.name, a.doctor ? doctorLabel(a.doctor) : null].filter(Boolean).join(" with ") || "In treatment"}
              </p>
              {!tv && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Move id={a.id} to="COMPLETED" label="Complete" icon={<CheckCheck className="size-3.5" aria-hidden />} />
                  <Link href={`/admin/patients/${a.patient.id}?tab=visits&appointmentId=${a.id}#record-visit`} className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-sm font-medium text-peacock hover:bg-mist">
                    Visit notes
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
              )}
            </div>
          </li>
        ))}
      </Column>

      <Column title="Done today" count={board.done.length} tv={tv} accent="bg-success">
        {board.done.length === 0 && empty("No completed visits yet")}
        {board.done.slice(0, tv ? 8 : 30).map((a) => (
          <li key={a.id} className={cn("flex items-center gap-3 px-4", tv ? "py-3" : "py-2.5")}>
            <Token n={a.tokenNumber} tv={false} tone="done" />
            <div className="min-w-0 flex-1">
              <p className={cn("truncate font-medium text-ink", tv && "text-xl")}>{name(a)}</p>
              <p className={cn("text-muted tabular", tv ? "text-base" : "text-xs")}>{a.completedAt ? `Finished ${formatTime(a.completedAt)}` : "Completed"}</p>
            </div>
          </li>
        ))}
      </Column>
    </div>
  );
}

/** Today's CONFIRMED/REQUESTED patients who haven't arrived yet. */
export function ArrivingList({ items, now }: { items: ApptRow[]; now: Date }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="arriving" className="mt-5 rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 id="arriving" className="font-sans text-[0.95rem] font-semibold text-ink">
          Arriving today
        </h2>
        <span className="text-sm text-muted tabular">{items.length}</span>
      </header>
      <ul className="divide-y divide-line/70">
        {items.map((a) => {
          const late = a.startAt < now;
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm">
              <span className={cn("w-20 shrink-0 font-semibold tabular", late ? "text-warning" : "text-ink")}>{formatTime(a.startAt)}</span>
              <Link href={`/admin/appointments/${a.id}`} className="min-w-0 flex-1 truncate hover:text-peacock">
                <span className="font-medium text-ink">{fullName(a.patient)}</span>
                <span className="text-muted">
                  {" "}
                  {a.service?.name ?? "Consultation"}
                  {a.doctor ? `, ${doctorLabel(a.doctor)}` : ""}
                </span>
              </Link>
              <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />
              <Move id={a.id} to="CHECKED_IN" label="Check in" icon={<DoorOpen className="size-3.5" aria-hidden />} variant="primary" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
