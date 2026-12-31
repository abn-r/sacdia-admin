import { Skeleton } from "@/components/ui/skeleton";

/** Loading state of the Reportes and Miembro del mes boards: same blocks as the page. */
export function BoardSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-9 w-56 rounded-lg" />
        <Skeleton className="h-9 w-64 rounded-lg" />
      </div>
      <div className="grid gap-6 rounded-2xl bg-primary-soft p-5 sm:p-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-2.5 w-full rounded-full" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-4 w-44" />
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      </div>
      <div className="space-y-3 rounded-xl bg-card p-5 shadow-card">
        <Skeleton className="h-5 w-52" />
        {Array.from({ length: rows }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

/** Loading state of one section's report. */
export function ReportSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-56" />
      </div>
      <Skeleton className="h-9 w-80 rounded-lg" />
      <Skeleton className="h-20 w-full rounded-xl" />
      <div className="grid gap-3 lg:grid-cols-2">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}
