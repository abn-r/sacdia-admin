import { getTranslations } from "next-intl/server";
import { DataTableShell } from "@/components/shared/data-table-shell";

const bar = (width: string) => <span className="block h-3 rounded-full bg-muted" style={{ width }} />;

/** Club inventory while it loads: summary as a grey bar, the condition segment without counts, grey rows. */
export default async function Loading() {
  const t = await getTranslations("inventory");
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("landing.loading")}
      </span>
      <div className="space-y-3">
        {bar("8rem")}
        {bar("16rem")}
        {bar("10rem")}
      </div>
      <div className="flex h-[68px] items-center rounded-xl bg-card px-4 shadow-card">{bar("60%")}</div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="h-9 w-72 max-w-full rounded-md bg-muted" />
        <span className="inline-flex gap-1 rounded-lg bg-muted p-1 text-sm text-muted-foreground">
          {(["filtersAll", "bueno", "regular", "malo"] as const).map((key) => (
            <span key={key} className="rounded-md px-3 py-1">
              {key === "filtersAll" ? t("club.filters.all") : t(`condition.${key}`)}
            </span>
          ))}
        </span>
        <span className="h-9 w-52 rounded-md bg-muted" />
      </div>
      <section className="space-y-3">
        {bar("12rem")}
        <DataTableShell>
          {[62, 48, 70, 54].map((w, i) => (
            <div key={i} className="flex h-[60px] items-center gap-4 border-b px-5 last:border-b-0">
              <span className="size-10 shrink-0 rounded-md bg-muted" />
              <div className="flex-1 space-y-1.5">
                {bar(`${w}%`)}
                {bar(`${w - 25}%`)}
              </div>
              <div className="hidden w-16 md:block">{bar("100%")}</div>
              <div className="w-10">{bar("100%")}</div>
            </div>
          ))}
        </DataTableShell>
      </section>
    </div>
  );
}
