import { getTranslations } from "next-intl/server";

/** «Cobro y entrega» while it loads: the two blocks in grey at their real height, no shimmer. */
export default async function Loading() {
  const t = await getTranslations("materials.collection");
  const bar = (width: string) => <span className="block h-3 rounded-full bg-muted" style={{ width }} />;
  const block = (rows: number) => (
    <div className="space-y-4 rounded-xl bg-card p-5 shadow-card">
      {bar("9rem")}
      <div className="divide-y rounded-lg border">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex h-10 items-center justify-between px-3">
            {bar("5rem")}
            {bar("8rem")}
          </div>
        ))}
      </div>
      {bar("80%")}
    </div>
  );
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("loading")}
      </span>
      <div className="space-y-2">
        <h1 className="font-semibold text-2xl text-foreground tracking-tight">{t("title")}</h1>
        {bar("22rem")}
      </div>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {block(3)}
        {block(2)}
      </div>
    </div>
  );
}
