import { Skeleton } from "@/components/ui/skeleton";

/** Shape of a club page: header, summary field and the two columns. */
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-10 rounded-2xl bg-primary-soft p-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-2.5 w-full rounded-full" />
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="space-y-3 max-lg:hidden">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-8 w-full" />
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, column) => (
          <div key={column} className="space-y-2">
            <Skeleton className="h-4 w-48" />
            <div className="overflow-hidden rounded-xl bg-card shadow-card">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-1.5 flex-1 rounded-full" />
                  <Skeleton className="h-4 w-14" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
