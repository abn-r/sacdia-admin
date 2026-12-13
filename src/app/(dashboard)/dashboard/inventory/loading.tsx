import { getTranslations } from "next-intl/server";
import { DataTableShell } from "@/components/shared/data-table-shell";

const bar = (width: string) => <span className="block h-3 rounded-full bg-muted" style={{ width }} />;

/** «Inventario de clubes» while it loads: grey rows of real height (3 asking, 8 clubs), no shimmer. */
export default async function Loading() {
  const t = await getTranslations("inventory.landing");
  const rows = (widths: number[]) =>
    widths.map((w, i) => (
      <div key={i} className="flex h-[52px] items-center gap-6 border-b px-5 last:border-b-0">
        <div className="flex-1">{bar(`${w}%`)}</div>
        <div className="hidden w-16 md:block">{bar("100%")}</div>
        <div className="w-20">{bar("100%")}</div>
      </div>
    ));
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loading")}
      </span>
      <div className="space-y-2">
        <h1 className="font-semibold text-2xl text-foreground tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </div>
      <section className="space-y-3">
        <h2 className="text-base font-semibold tracking-tight text-foreground">{t("attention.heading")}</h2>
        <DataTableShell>{rows([46, 38, 52])}</DataTableShell>
      </section>
      <section className="space-y-3">
        <h2 className="text-base font-semibold tracking-tight text-foreground">{t("all.heading")}</h2>
        <span className="block h-9 w-64 max-w-full rounded-md bg-muted" />
        <DataTableShell>{rows([44, 56, 40, 50, 36, 48, 42, 54])}</DataTableShell>
      </section>
    </div>
  );
}
