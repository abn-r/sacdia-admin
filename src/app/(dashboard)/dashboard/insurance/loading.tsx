import { getTranslations } from "next-intl/server";

import { DataTableShell } from "@/components/shared/data-table-shell";
import { Skeleton } from "@/components/ui/skeleton";

/** Mimics «Cobertura del seguro»: header, year line, four figures, controls and the club table. */
export default async function Loading() {
  const t = await getTranslations("insurance_coverage.page");
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loading")}
      </span>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="hidden h-9 w-36 sm:block" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-4 w-[28rem] max-w-full" />
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-4">
          {[0, 1, 2, 3].map((cell) => (
            <div key={cell} className="space-y-2 bg-card p-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-9 w-44" />
      </div>
      <DataTableShell>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="flex h-14 items-center gap-4 border-b px-4 last:border-b-0">
            <div className="w-1/4 min-w-28 space-y-1.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
            <Skeleton className="hidden h-5 w-16 md:block" />
            <Skeleton className="ml-auto h-4 w-20" />
            <Skeleton className="hidden h-4 w-10 md:block" />
            <Skeleton className="hidden h-4 w-10 md:block" />
            <Skeleton className="hidden h-4 w-10 md:block" />
          </div>
        ))}
      </DataTableShell>
    </div>
  );
}
