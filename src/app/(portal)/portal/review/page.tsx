import type { Metadata } from "next";
import { MessageSquareHeart } from "lucide-react";
import { ReviewForm } from "@/components/portal/review-form";
import { PageHeading, SectionHeading } from "@/components/portal/ui";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, Stars } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { getPortalContext, withP, type SearchParamsInput } from "@/server/portal/context";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Write a review" };

const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: "Waiting for approval", tone: "marigold" },
  APPROVED: { label: "Published", tone: "success" },
  HIDDEN: { label: "Not published", tone: "neutral" },
};

export default async function ReviewPage({ searchParams }: { searchParams: SearchParamsInput }) {
  const { patient } = await getPortalContext(searchParams);
  const [settings, completed, reviews] = await Promise.all([
    getSettings(),
    db.appointment.findMany({
      where: { patientId: patient.id, status: "COMPLETED" },
      select: { service: { select: { id: true, name: true } } },
      orderBy: { startAt: "desc" },
      take: 50,
    }),
    db.review.findMany({ where: { patientId: patient.id }, orderBy: { createdAt: "desc" }, take: 20, include: { service: { select: { name: true } } } }),
  ]);
  const services = [...new Map(completed.flatMap((a) => (a.service ? [[a.service.id, a.service] as const] : []))).values()];

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div>
        <PageHeading title="Share your experience" description="Your words help other families in Hosur find a dentist they can trust, and help us get better." />
        {completed.length === 0 ? (
          <EmptyState
            icon={<MessageSquareHeart className="size-8" />}
            title="Reviews open after your first visit"
            action={
              <LinkButton href={withP("/portal/book", patient.id)} variant="accent">
                Book a visit
              </LinkButton>
            }
          >
            Once {patient.relation === "Self" ? "you've" : `${patient.firstName} has`} completed a visit with us, you can tell others how it went.
          </EmptyState>
        ) : (
          <ReviewForm patientId={patient.id} services={services} homeHref={withP("/portal", patient.id)} googleReviewUrl={settings.googleReviewUrl} />
        )}
      </div>

      <section aria-labelledby="past-reviews">
        <SectionHeading id="past-reviews" title="Your reviews" />
        {reviews.length ? (
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id}>
                <Card className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <Stars rating={r.rating} size={15} />
                    <Badge tone={STATUS[r.status]?.tone}>{STATUS[r.status]?.label ?? r.status}</Badge>
                  </div>
                  {r.title && <p className="mt-2 font-semibold text-ink">{r.title}</p>}
                  <p className="mt-1 line-clamp-4 text-sm text-ink-soft">{r.text}</p>
                  <p className="mt-2 text-xs text-muted">
                    {formatDate(r.createdAt)}
                    {r.service ? `, ${r.service.name}` : ""}
                  </p>
                  {r.reply && <p className="mt-3 rounded-xl bg-mist-2 px-3 py-2 text-sm text-ink-soft">Reply from the clinic: {r.reply}</p>}
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-line px-5 py-6 text-sm text-muted">Reviews you write will appear here with their status.</p>
        )}
      </section>
    </div>
  );
}
