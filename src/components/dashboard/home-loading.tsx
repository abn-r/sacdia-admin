import { useTranslations } from "next-intl";

import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import type { HomeLayoutKind } from "@/lib/dashboard/operations-home";

function FieldSkeleton() {
  return (
    <div className="space-y-4 rounded-2xl bg-primary-soft p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-40 max-w-[40%]" />
      </div>
      <Skeleton className="h-8 w-48 max-w-full" />
      <Skeleton className="h-2.5 w-full rounded-full" />
      <div className="flex flex-wrap gap-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="space-y-2.5 pt-1">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-4 w-full" />
        ))}
      </div>
    </div>
  );
}

function CardSkeleton({ title, rows, columns }: { title: string; rows: number; columns: readonly string[] }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
      <p className="mb-4 text-base font-semibold tracking-tight text-muted-foreground">{title}</p>
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="flex items-center gap-4">
            {columns.map((width, column) => (
              <Skeleton key={column} className="h-4" style={{ width }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Loading state of Inicio in the order the role will see it: the pastor's
 * single field; dispatch (field pair, «Bandejas», «Mis clubes»); supervise
 * (field pair, «Territorio», «Por atender»).
 */
export function HomeLoading({ kind }: { kind: HomeLayoutKind }) {
  const t = useTranslations("dashboardHub.home");
  const tShared = useTranslations("shared");

  const queues = (
    <CardSkeleton
      key="queues"
      title={kind === "supervise" ? t("board.compactTitle") : t("board.title")}
      rows={kind === "supervise" ? 3 : 6}
      columns={["30%", "20%", "30%"]}
    />
  );
  const territory = (
    <CardSkeleton
      key="territory"
      title={kind === "supervise" ? t("territory.title") : t("clubsField.title")}
      rows={5}
      columns={["34%", "14%", "14%", "10%", "12%"]}
    />
  );

  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {tShared("pageSkeleton.loading")}
      </span>
      <div className="space-y-2">
        <PageHeader title={t("title")} />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {kind === "pastor" ? (
        <FieldSkeleton />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[7fr_5fr]">
            <FieldSkeleton />
            <FieldSkeleton />
          </div>
          {kind === "supervise" ? [territory, queues] : [queues, territory]}
        </>
      )}
    </div>
  );
}
