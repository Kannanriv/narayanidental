import { Skeleton } from "@/components/portal/ui";

export default function PortalLoading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-8">
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-72 max-w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Skeleton className="h-56 rounded-[1.5rem]" />
        <Skeleton className="h-56 rounded-[1rem]" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-24 rounded-[1rem]" />
        <Skeleton className="h-24 rounded-[1rem]" />
      </div>
      <span className="sr-only">Loading your portal</span>
    </div>
  );
}
