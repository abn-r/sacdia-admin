import { getTranslations } from "next-intl/server";

import { DataTableShell } from "@/components/shared/data-table-shell";
import { Skeleton } from "@/components/ui/skeleton";

/** Mimics the config screen: header, then the price block or the field table. */
export default async function Loading() {
  const t = await getTranslations("insurance_config");
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loading")}
      </span>
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-9 w-24" />
      </div>
      <DataTableShell>
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="flex h-14 items-center gap-4 border-b px-4 last:border-b-0"
          >
            <Skeleton className="h-4 w-1/3 min-w-24" />
            <Skeleton className="hidden h-4 w-1/5 md:block" />
            <Skeleton className="ml-auto h-5 w-20" />
          </div>
        ))}
      </DataTableShell>
    </div>
  );
}
