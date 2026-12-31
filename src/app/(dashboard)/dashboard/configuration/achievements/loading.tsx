import { Skeleton } from "@/components/ui/skeleton";

/** Logros while loading: header, tabs and search, then two category sections. */
export default function AchievementsLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-9 w-44" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-9 w-64 max-w-full" />
      </div>
      {Array.from({ length: 2 }).map((_, section) => (
        <div key={section} className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
          <div className="space-y-2">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="divide-y rounded-xl border bg-card">
            {Array.from({ length: 3 }).map((_, row) => (
              <div key={row} className="flex items-center gap-3 px-4 py-2.5">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                </div>
                <Skeleton className="h-8 w-16" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
