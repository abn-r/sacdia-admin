import { Skeleton } from "@/components/ui/skeleton";

/** Variables while loading: search row, then a topic section with a few rows. */
export default function VariablesLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-64 max-w-full" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="divide-y rounded-xl border bg-card">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-2 px-5 py-4">
              <div className="flex items-start justify-between gap-6">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-56" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-8 w-24" />
              </div>
              <Skeleton className="h-4 w-full max-w-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
