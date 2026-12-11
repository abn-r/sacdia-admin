import { getTranslations } from "next-intl/server";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * First load of «Actividades»: header, the club / section / view row, the
 * period bar, the summary field and a table. Later period changes keep the
 * page and show the board's own skeleton (Suspense in the page).
 */
export default async function Loading() {
  const t = await getTranslations("people.activities.screen");
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loading")}
      </span>
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-8 w-56 rounded-full" />
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="ml-auto h-9 w-36 max-sm:ml-0 max-sm:w-full" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-9 w-56 max-sm:w-full" />
        <Skeleton className="h-9 w-52" />
        <Skeleton className="ml-auto h-8 w-72 max-lg:ml-0 max-lg:w-full" />
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-card shadow-card sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-2 px-4 py-3.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-3 w-32 max-w-full" />
          </div>
        ))}
      </div>
      <DataTableShell>
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex h-14 items-center gap-4 border-b px-4 last:border-b-0">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="hidden h-4 w-32 md:block" />
          </div>
        ))}
      </DataTableShell>
    </div>
  );
}
