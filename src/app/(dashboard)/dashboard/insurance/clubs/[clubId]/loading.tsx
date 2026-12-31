import { getTranslations } from "next-intl/server";

import { Skeleton } from "@/components/ui/skeleton";

/** Mimics the club's insurance: header, figures, filters, section groups and the right rail. */
export default async function Loading() {
  const t = await getTranslations("insurance_coverage.page");
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loadingClub")}
      </span>
      <div className="space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-4 w-[26rem] max-w-full" />
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-4">
          {[0, 1, 2, 3].map((cell) => (
            <div key={cell} className="space-y-2 bg-card p-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-9 w-96 max-w-full" />
            <Skeleton className="h-9 w-64 md:ml-auto" />
          </div>
          {[0, 1].map((group) => (
            <div key={group} className="overflow-hidden rounded-xl bg-card shadow-card">
              <div className="flex h-12 items-center gap-3 px-4">
                <Skeleton className="size-5 rounded-full" />
                <Skeleton className="h-4 w-48" />
                <Skeleton className="ml-auto h-4 w-24" />
              </div>
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex h-14 items-center gap-3 border-t px-4">
                  <Skeleton className="size-7 rounded-full" />
                  <Skeleton className="h-4 w-1/4 min-w-24" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="ml-auto hidden h-4 w-16 md:block" />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
