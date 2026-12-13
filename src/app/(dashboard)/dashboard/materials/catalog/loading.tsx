import { getTranslations } from "next-intl/server";
import { DataTableShell } from "@/components/shared/data-table-shell";

/** «Catálogo» while it loads: a group row and product rows of real height in grey, no shimmer. */
export default async function Loading() {
  const t = await getTranslations("materials.catalog");
  const bar = (width: string) => <span className="block h-3 rounded-full bg-muted" style={{ width }} />;
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loading")}
      </span>
      <div className="space-y-2">
        <h1 className="font-semibold text-2xl text-foreground tracking-tight">{t("title")}</h1>
        {bar("20rem")}
      </div>
      <div className="h-9 border-b" />
      <div className="flex flex-wrap gap-2">
        <span className="h-9 w-48 rounded-md bg-muted" />
        <span className="h-9 w-72 max-w-full rounded-lg bg-muted" />
        <span className="h-9 w-36 rounded-md bg-muted" />
        <span className="h-9 w-64 rounded-md bg-muted" />
      </div>
      <DataTableShell>
        <div className="flex h-10 items-center border-b bg-muted/50 px-5">{bar("12rem")}</div>
        {[70, 58, 76, 64, 68, 60].map((w, i) => (
          <div key={i} className="flex h-[52px] items-center gap-6 border-b px-5 last:border-b-0">
            <div className="flex-1 space-y-1.5">
              {bar(`${w}%`)}
              {bar(`${w - 25}%`)}
            </div>
            <div className="hidden w-20 md:block">{bar("100%")}</div>
            <div className="w-12">{bar("100%")}</div>
          </div>
        ))}
      </DataTableShell>
    </div>
  );
}
