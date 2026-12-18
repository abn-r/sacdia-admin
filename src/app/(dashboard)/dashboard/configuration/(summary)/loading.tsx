import { Skeleton } from "@/components/ui/skeleton";

/** Resumen while it loads: title, then three area lines. Nested screens bring their own loading. */
export default function ConfigurationSummaryLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="hidden space-y-2 md:block">
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-7 w-full" />
        </div>
        <div className="divide-y rounded-xl border bg-card">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2 px-5 py-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-full max-w-xl" />
              <Skeleton className="h-4 w-56" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
