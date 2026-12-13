import { getTranslations } from "next-intl/server";
import { DataTableShell } from "@/components/shared/data-table-shell";

/** «Pedidos de materiales» while it loads: rows of real height in grey, no shimmer. */
export default async function Loading() {
  const t = await getTranslations("materials.orders");
  const bar = (width: string) => <span className="block h-3 rounded-full bg-muted" style={{ width }} />;
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loading")}
      </span>
      <div className="space-y-2">
        <h1 className="font-semibold text-2xl text-foreground tracking-tight">{t("title")}</h1>
        {bar("18rem")}
      </div>
      <div className="h-9 border-b" />
      <div className="flex flex-wrap gap-2">
        <span className="h-9 w-80 max-w-full rounded-lg bg-muted" />
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="h-9 w-48 rounded-md bg-muted" />
        <span className="h-9 w-48 rounded-md bg-muted" />
        <span className="h-9 w-64 rounded-md bg-muted" />
      </div>
      <DataTableShell>
        {[72, 64, 80, 58, 76, 66, 70].map((w, i) => (
          <div key={i} className="flex h-[52px] items-center gap-6 border-b px-5 last:border-b-0">
            <div className="w-28 space-y-1.5">
              {bar("100%")}
              {bar("60%")}
            </div>
            <div className="hidden flex-1 space-y-1.5 md:block">
              {bar(`${w}%`)}
              {bar(`${w - 20}%`)}
            </div>
            <div className="ml-auto w-16">{bar("100%")}</div>
          </div>
        ))}
      </DataTableShell>
    </div>
  );
}
