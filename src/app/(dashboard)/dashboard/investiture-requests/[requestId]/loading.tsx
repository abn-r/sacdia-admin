import { Skeleton } from "@/components/ui/skeleton";

/** Flat blocks at the real size of the summary and the person rows. */
export default function InvestitureRequestDetailLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="space-y-3">
        <Skeleton className="h-3 w-64 max-w-full" />
        <div className="flex items-start gap-4">
          <Skeleton className="size-14 shrink-0 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-72 max-w-full" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
        </div>
      </div>
      <Skeleton className="h-[148px] w-full rounded-xl" />
      <div className="overflow-hidden rounded-xl bg-card shadow-card">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex h-[68px] items-center gap-4 border-b px-4 last:border-b-0">
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-10 w-36 sm:h-8" />
          </div>
        ))}
      </div>
    </div>
  );
}
