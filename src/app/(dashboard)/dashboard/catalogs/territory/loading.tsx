import { getTranslations } from "next-intl/server";

import { Skeleton } from "@/components/ui/skeleton";

/** Four columns of placeholder rows, the shape of the territory page. */
export default async function Loading() {
  const t = await getTranslations("catalogs");
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only" role="status">
        {t("territory.loading")}
      </span>
      <div className="space-y-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid min-h-[520px] grid-cols-4 overflow-hidden rounded-lg border bg-card max-[900px]:min-h-0 max-[900px]:grid-cols-1">
        {Array.from({ length: 4 }, (_, column) => (
          <div
            key={column}
            className="flex flex-col gap-2 border-l p-3 first:border-l-0 max-[900px]:border-l-0 max-[900px]:[&:not(:first-child)]:hidden"
          >
            <Skeleton className="h-5 w-24" />
            {Array.from({ length: 7 }, (_, row) => (
              <Skeleton key={row} className="h-11 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
