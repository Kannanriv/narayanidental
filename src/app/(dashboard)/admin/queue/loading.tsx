import { Skeleton } from "@/components/dashboard/clinical/bits";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-2 h-8 w-56" />
      <Skeleton className="mb-6 h-4 w-72" />
      <Skeleton className="h-[28rem] w-full rounded-[var(--radius-card)]" />
    </div>
  );
}
