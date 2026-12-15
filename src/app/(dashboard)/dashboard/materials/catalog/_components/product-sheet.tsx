"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Lock, Pencil } from "lucide-react";
import { MoneyFormat } from "@/components/materials/money-format";
import { QuietNote } from "@/components/materials/quiet-note";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MATERIALS_CATALOG_HREF } from "@/lib/materials/routes";
import type { MaterialInventoryProduct } from "@/lib/types/materials";
import { InactiveChip, StockLevelChip, useProgramLabel } from "./stock-chips";
import { StockFigure } from "./stock-adjust";

/**
 * Product sheet: the only path on a phone. Operators adjust stock (per option
 * when there are variants), edit and deactivate; everyone else reads it.
 */
export function ProductSheet({
  product,
  canOperate,
  onOpenChange,
  onToggle,
}: {
  product: MaterialInventoryProduct | null;
  canOperate: boolean;
  onOpenChange: (open: boolean) => void;
  onToggle: (product: MaterialInventoryProduct) => void;
}) {
  const t = useTranslations("materials.catalog.sheet");
  const programLabel = useProgramLabel();

  return (
    <Sheet open={product !== null} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:w-full gap-0 data-[side=right]:sm:max-w-md">
        {product ? (
          <>
            <SheetHeader className="gap-1 border-b pr-14">
              <p className="text-xs text-muted-foreground">{t("context", { field: product.local_field.name })}</p>
              <div className="flex items-start justify-between gap-3">
                <SheetTitle className="text-lg font-semibold tracking-tight">{product.title}</SheetTitle>
                {product.active ? <StockLevelChip stock={product.stock} /> : <InactiveChip />}
              </div>
              <SheetDescription>{product.sku}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <dl aria-label={t("figures")} className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-muted px-3 py-2.5">
                  <dt className="text-xs text-muted-foreground">{t("price")}</dt>
                  <dd className="text-lg font-semibold tabular-nums text-foreground">
                    <MoneyFormat centavos={product.price_centavos} />
                  </dd>
                </div>
                <div className="rounded-lg bg-muted px-3 py-2.5">
                  <dt className="text-xs text-muted-foreground">{t("stock")}</dt>
                  <dd className="text-lg font-semibold tabular-nums text-foreground">{product.stock}</dd>
                </div>
              </dl>

              {product.variants && product.variants.options.length > 0 ? (
                <section className="space-y-2">
                  <h3 className="flex items-baseline justify-between text-sm font-semibold tracking-tight text-foreground">
                    <span>{t("byOption", { type: product.variants.type })}</span>
                    <span className="text-xs font-normal tabular-nums text-muted-foreground">
                      {t("total", { count: product.stock })}
                    </span>
                  </h3>
                  <ul className="divide-y rounded-lg border">
                    {product.variants.options.map((option) => (
                      <li key={option.id} className="flex min-h-11 items-center gap-2 px-3 py-1.5">
                        <b className="flex-1 font-medium text-foreground">{option.label}</b>
                        <StockLevelChip stock={option.stock} />
                        <StockFigure
                          canAdjust={canOperate}
                          target={{
                            productId: product.id,
                            title: product.title,
                            stock: option.stock,
                            option: { id: option.id, label: option.label },
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                  {canOperate ? <QuietNote>{t("optionsNote")}</QuietNote> : null}
                </section>
              ) : (
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold tracking-tight text-foreground">{t("stock")}</h3>
                  <ul className="rounded-lg border">
                    <li className="flex min-h-11 items-center gap-2 px-3 py-1.5">
                      <b className="flex-1 font-medium text-foreground">{t("pieces")}</b>
                      <StockLevelChip stock={product.stock} />
                      <StockFigure
                        canAdjust={canOperate}
                        target={{ productId: product.id, title: product.title, stock: product.stock }}
                      />
                    </li>
                  </ul>
                </section>
              )}

              <section className="space-y-2">
                <h3 className="text-sm font-semibold tracking-tight text-foreground">{t("data")}</h3>
                <dl className="divide-y rounded-lg border text-sm">
                  {[
                    [t("program"), programLabel(product.programa)],
                    [t("category"), product.cat.label],
                    [t("field"), product.local_field.name],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 px-3 py-2.5">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-medium text-foreground">{value}</dd>
                    </div>
                  ))}
                  <div className="flex items-start justify-between gap-4 px-3 py-2.5">
                    <dt className="text-muted-foreground">{t("description")}</dt>
                    <dd className="text-right font-medium text-foreground">
                      {product.description ? (
                        product.description
                      ) : (
                        <span className="font-normal text-muted-foreground">{t("noDescription")}</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            <SheetFooter className="border-t">
              {canOperate ? (
                <div className="flex items-center justify-between gap-2">
                  <Button type="button" variant="ghost" onClick={() => onToggle(product)}>
                    {product.active ? t("deactivate") : t("activate")}
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`${MATERIALS_CATALOG_HREF}/${product.id}/edit`}>
                      <Pencil className="size-4" aria-hidden="true" />
                      {t("edit")}
                    </Link>
                  </Button>
                </div>
              ) : (
                <QuietNote icon={Lock}>{t("readOnly")}</QuietNote>
              )}
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
