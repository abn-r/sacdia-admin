import { Skeleton } from "@/components/ui/skeleton";

/** Same blocks as the page: header, the year's field, the consequences in two columns. */
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="space-y-4 rounded-2xl bg-primary-soft p-5 sm:p-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-96 max-w-full" />
        <Skeleton className="h-4 w-full max-w-xl" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((column) => (
          <div key={column} className="grid gap-4">
            {[0, 1, 2].map((group) => (
              <div key={group} className="space-y-3 rounded-xl bg-card p-4 shadow-card">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-7 w-16" />
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
