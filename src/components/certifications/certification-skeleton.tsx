import { getTranslations } from "next-intl/server";

import { DataTableShell } from "@/components/shared/data-table-shell";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Loading of a certification page with bars of the real size: header, the
 * five figures (or the program box), the search and one group of rows.
 */
export async function CertificationPageSkeleton({ variant = "follow-up" }: { variant?: "follow-up" | "program" }) {
  const t = await getTranslations("shared");
  return (
    <div className="space-y-5" aria-busy="true">
      <span className="sr-only" role="status">
        {t("pageSkeleton.loading")}
      </span>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-8 w-[min(560px,90%)]" />
          <Skeleton className="h-4 w-[min(420px,80%)]" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-9 w-36" />
      </div>
      {variant === "follow-up" ? (
        <>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border shadow-card sm:grid-cols-3 xl:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))]">
            {Array.from({ length: 5 }, (_, i) => (
              <div
                key={i}
                className={`flex min-h-[84px] flex-col gap-2 bg-card px-3.5 py-3 ${i === 0 ? "col-span-2 sm:col-span-1" : ""} ${i === 4 ? "sm:col-span-2 xl:col-span-1" : ""}`}
              >
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-[22px] w-3/5" />
              </div>
            ))}
          </div>
          <Skeleton className="h-9 w-full md:w-72" />
        </>
      ) : (
        <Skeleton className="h-10 w-full" />
      )}
      <DataTableShell>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] gap-4 border-b px-3 py-4 last:border-b-0 md:grid-cols-[28%_1fr_6rem_8rem]">
            <Skeleton className="h-3.5" style={{ width: `${[72, 58, 84, 64, 76, 60, 70][i]}%` }} />
            <Skeleton className="hidden h-3.5 md:block" style={{ width: `${[58, 84, 64, 76, 60, 72, 66][i]}%` }} />
            <Skeleton className="ml-auto h-3.5 w-14" />
            <Skeleton className="ml-auto hidden h-3.5 w-16 md:block" />
          </div>
        ))}
      </DataTableShell>
    </div>
  );
}
