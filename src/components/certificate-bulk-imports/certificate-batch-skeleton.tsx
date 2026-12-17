import { Skeleton } from "@/components/ui/skeleton";
import { DataTableShell } from "@/components/shared/data-table-shell";

/** A row with the real shape: section logo, member over club, certificate badges, progress, age. */
function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 border-b px-5 py-3 last:border-0 max-sm:flex-wrap max-sm:gap-y-2">
      <Skeleton className="size-7 rounded-full" />
      <div className="min-w-0 flex-1 space-y-1.5 max-sm:basis-1/2">
        <Skeleton className="h-4 w-40 max-w-full" />
        <Skeleton className="h-3 w-28" />
      </div>
      <div className="space-y-1.5 max-sm:basis-full">
        <div className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="size-[22px] rounded-md" />
          ))}
        </div>
        <Skeleton className="h-3 w-36" />
      </div>
      <Skeleton className="h-4 w-12 sm:ml-6" />
      <Skeleton className="h-4 w-16 sm:ml-6" />
    </div>
  );
}

/** Loading state of the certificate uploads queue: header, tabs, filters and a table of rows. */
export function CertificateBatchQueueSkeleton({ rows = 7, label }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={label}>
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="space-y-4">
        <div className="flex gap-3 overflow-hidden border-b pb-2.5">
          {[28, 36, 28].map((w, i) => (
            <Skeleton key={i} className="h-4 shrink-0" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-9 w-[300px] max-sm:w-full" />
          <Skeleton className="h-9 w-[220px] max-sm:w-full" />
        </div>
        <DataTableShell>
          {Array.from({ length: rows }, (_, i) => (
            <SkeletonRow key={i} />
          ))}
        </DataTableShell>
      </div>
    </div>
  );
}
