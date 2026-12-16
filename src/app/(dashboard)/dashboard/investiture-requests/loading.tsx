import { Skeleton } from "@/components/ui/skeleton";

/** Flat rows at the real size of a list row, so nothing jumps when the data lands. */
export default function InvestitureRequestsLoading() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48 max-w-full" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
        <Skeleton className="h-9 w-56" />
      </div>
      <div className="flex items-end justify-between gap-3 border-b">
        <Skeleton className="mb-2 h-5 w-48" />
        <Skeleton className="mb-2 h-9 w-44" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-9 w-full sm:w-72" />
      </div>
      <div className="overflow-hidden rounded-xl bg-card shadow-card">
        <Skeleton className="h-9 w-full rounded-none" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex h-[68px] items-center gap-4 border-b px-3 last:border-b-0">
            <Skeleton className="size-5 shrink-0" />
            <Skeleton className="h-4 w-44 max-w-[40%]" />
            <Skeleton className="hidden h-4 w-32 sm:block" />
            <Skeleton className="hidden h-4 w-28 sm:block" />
            <Skeleton className="ml-auto h-10 w-20 sm:h-8" />
          </div>
        ))}
      </div>
    </div>
  );
}
