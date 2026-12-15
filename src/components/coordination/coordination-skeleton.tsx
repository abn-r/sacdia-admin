import { Skeleton } from "@/components/ui/skeleton";

/** Mirror of the screen while it loads: summary field, then zone groups (field) or the table of fields. */
export function CoordinationSkeleton({ variant = "field", withHeader = false }: { variant?: "field" | "territory"; withHeader?: boolean }) {
  return (
    <div className="space-y-6" role="status" aria-busy="true" data-testid="coordination-loading">
      {withHeader ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
      ) : null}
      <div className="grid gap-6 rounded-2xl bg-primary-soft p-5 sm:p-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-2.5 w-full rounded-full" />
          <div className="flex gap-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <div className="space-y-3">
          <Skeleton className="h-4 w-40" />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      </div>
      {(variant === "field" ? [3, 3] : [6]).map((rows, index) => (
        <div key={index} className="space-y-3 rounded-xl bg-card p-4 shadow-card">
          <Skeleton className="h-4 w-40" />
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="ml-auto h-4 w-16" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
