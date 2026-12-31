import { Skeleton } from "@/components/ui/skeleton";
import { DataTableShell } from "@/components/shared/data-table-shell";

/** A row with the real shape: name over place, three logo slots, members, step chip. */
function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 border-b px-5 py-3 last:border-0 max-sm:flex-wrap max-sm:gap-y-2">
      <div className="min-w-0 flex-1 space-y-1.5 max-sm:basis-2/3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-56 max-w-full" />
      </div>
      <div className="flex gap-1.5">
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="size-6 rounded-full" />
      </div>
      <Skeleton className="h-4 w-8 sm:ml-6" />
      <Skeleton className="h-5 w-56 rounded-md max-sm:basis-full sm:ml-6" />
    </div>
  );
}

/** Loading state of the clubs list: header, tab row, filters and a card of rows. */
export function ClubsListSkeleton({ rows = 9, label }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={label}>
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="space-y-4">
        <div className="flex gap-3 overflow-hidden border-b pb-2.5">
          {[16, 28, 24, 36, 24, 28, 24].map((w, i) => (
            <Skeleton key={i} className="h-4 shrink-0" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-9 w-[300px] max-sm:w-full" />
          <Skeleton className="h-9 w-[200px] max-sm:w-full" />
        </div>
        <DataTableShell>
          <div className="flex items-center justify-between border-b px-5 py-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-3 w-24" />
          </div>
          {Array.from({ length: rows }, (_, i) => (
            <SkeletonRow key={i} />
          ))}
        </DataTableShell>
      </div>
    </div>
  );
}
