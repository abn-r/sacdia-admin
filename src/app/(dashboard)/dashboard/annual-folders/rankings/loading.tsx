import { Skeleton } from "@/components/ui/skeleton";

/** Shape of «Progreso anual»: header, filters, summary field, tabs and an 8-row table. */
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="flex flex-wrap gap-6">
        <Skeleton className="h-14 w-80 max-w-full" />
        <Skeleton className="h-14 w-40" />
      </div>
      <div className="grid gap-10 rounded-2xl bg-primary-soft p-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          <Skeleton className="h-5 w-64 max-w-full" />
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-2.5 w-full rounded-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="space-y-3 max-lg:hidden">
          <Skeleton className="h-4 w-56" />
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
      </div>
      <div className="flex gap-4 border-b pb-2">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-24" />
      </div>
      <div className="overflow-hidden rounded-xl bg-card shadow-card">
        <div className="border-b px-5 py-4">
          <Skeleton className="h-5 w-56" />
        </div>
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 border-b px-5 py-3 last:border-b-0">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-10" />
            <Skeleton className="h-1.5 flex-1 rounded-full" />
            <Skeleton className="h-5 w-20 max-md:hidden" />
          </div>
        ))}
      </div>
    </div>
  );
}
