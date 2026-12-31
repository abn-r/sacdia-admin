import { getTranslations } from "next-intl/server";

/** The order while it loads: blocks of real height in grey, no shimmer. */
export default async function Loading() {
  const t = await getTranslations("materials.order");
  const bar = (width: string) => <span className="block h-3 rounded-full bg-muted" style={{ width }} />;
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loadingTitle")}
      </span>
      <div className="space-y-2">
        {bar("6rem")}
        <span className="block h-7 w-40 rounded-md bg-muted" />
        {bar("24rem")}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-xl bg-card shadow-card">
          {[70, 55, 80, 62].map((w, i) => (
            <div key={i} className="flex h-[64px] items-center gap-6 border-b px-4 last:border-b-0">
              <div className="flex-1 space-y-1.5">
                {bar(`${w}%`)}
                {bar("30%")}
              </div>
              <div className="w-16">{bar("100%")}</div>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <div className="h-48 rounded-xl bg-card shadow-card" />
          <div className="h-24 rounded-xl bg-card shadow-card" />
          <div className="h-32 rounded-xl bg-card shadow-card" />
        </div>
      </div>
    </div>
  );
}
