import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the real detail: header, four summary cells, tab bar and two blocks. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" className="space-y-5">
      <Skeleton className="h-4 w-56" />
      <div className="flex items-start gap-4">
        <Skeleton className="size-14 shrink-0 rounded-xl" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-9 w-full max-w-xl" />
      <div className="max-w-[1040px] space-y-6">
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  );
}
