import { getTranslations } from "next-intl/server";

import { DataTableShell } from "@/components/shared/data-table-shell";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Mirrors the screen: title and finding, the three tabs, and a table frame
 * with its head (title, search) and rows of person, section, club, dates and
 * the right-hand figure.
 */
export default async function Loading() {
  const t = await getTranslations("shared");
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only" role="status">
        {t("pageSkeleton.loading")}
      </span>
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="flex gap-2 border-b pb-2">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-6 w-24" />
      </div>
      <DataTableShell>
        <div className="flex items-center gap-3 border-b px-3 py-2.5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="ml-auto h-8 w-64 max-sm:w-full" />
        </div>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b px-3 py-3 last:border-b-0">
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="size-5 max-md:hidden" />
            <Skeleton className="h-4 w-32 max-md:hidden" />
            <Skeleton className="h-4 w-20 max-md:hidden" />
            <Skeleton className="ml-auto h-4 w-16" />
          </div>
        ))}
      </DataTableShell>
    </div>
  );
}
