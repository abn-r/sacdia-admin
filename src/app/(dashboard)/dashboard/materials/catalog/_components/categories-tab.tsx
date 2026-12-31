import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { Eye, Lock, Pencil, Tag } from "lucide-react";
import { QuietNote } from "@/components/materials/quiet-note";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { ErrorState, ErrorStateTableRow } from "@/components/shared/error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import { MATERIALS_CATALOG_HREF } from "@/lib/materials/routes";
import type { MaterialCategoryAdminV2 } from "@/lib/types/materials";

/**
 * Categorías tab (C8). Categories belong to every field: «La usan» comes from
 * `used_by`, and «Editar» only shows when the API says `can_edit`.
 */
export function CategoriesTab({
  categories,
  canOperate,
  loadFailure,
}: {
  categories: MaterialCategoryAdminV2[];
  canOperate: boolean;
  loadFailure: ErrorStateFromError | null;
}) {
  const t = useTranslations("materials.catalog");
  const format = useFormatter();
  const bold = (chunks: React.ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;
  const columns = canOperate ? 6 : 5;

  const usedBy = (c: MaterialCategoryAdminV2) =>
    c.used_by && c.used_by.length > 0
      ? format.list(
          c.used_by.map((f) => f.name),
          { type: "conjunction" },
        )
      : null;

  const action = (c: MaterialCategoryAdminV2) =>
    c.can_edit === false ? (
      <span className="inline-flex max-w-64 items-start gap-1.5 text-left text-xs text-muted-foreground whitespace-normal">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {t("categories.locked")}
      </span>
    ) : (
      <Button asChild variant="outline" size="sm">
        <Link
          href={`${MATERIALS_CATALOG_HREF}/categories/${c.id}/edit`}
          aria-label={t("categories.editLabel", { label: c.label })}
        >
          <Pencil className="size-3.5" aria-hidden="true" />
          {t("categories.edit")}
        </Link>
      </Button>
    );

  const empty = (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center" data-slot="categories-empty">
      <Tag className="size-6 text-muted-foreground" aria-hidden="true" />
      <p className="font-medium">{t("categories.empty")}</p>
      <p className="max-w-md text-sm text-muted-foreground">{t("categories.emptyText")}</p>
    </div>
  );

  return (
    <div className="space-y-4">
      {canOperate ? (
        <QuietNote>{t("categories.intro")}</QuietNote>
      ) : (
        <QuietNote icon={Eye}>{t.rich("notes.readOnly", { b: bold })}</QuietNote>
      )}

      <section aria-label={t("categories.label")}>
        <DataTableShell>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">{t("categories.category")}</TableHead>
                  <TableHead>{t("categories.usedBy")}</TableHead>
                  <TableHead className="text-right">{t("categories.products")}</TableHead>
                  <TableHead className="text-right">{t("categories.order")}</TableHead>
                  <TableHead>{t("categories.status")}</TableHead>
                  {canOperate ? <TableHead className="pr-5 text-right">{t("categories.action")}</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadFailure ? (
                  <ErrorStateTableRow
                    colSpan={columns}
                    kind={loadFailure.kind}
                    {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
                    title={t("categories.error")}
                    retry
                  />
                ) : categories.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={columns} className="p-0 whitespace-normal">
                      {empty}
                    </TableCell>
                  </TableRow>
                ) : (
                  categories.map((c) => (
                    <TableRow key={c.id} data-category-id={c.id}>
                      <TableCell className="pl-5">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{c.label}</span>
                          <span className="text-xs text-muted-foreground">{c.slug}</span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-80 whitespace-normal">
                        {usedBy(c) ?? <span className="text-muted-foreground">{t("categories.nobody")}</span>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{c.product_count}</TableCell>
                      <TableCell className="text-right tabular-nums">{c.sort_order}</TableCell>
                      <TableCell>
                        {c.active ? (
                          <span className="text-muted-foreground">{t("categories.active")}</span>
                        ) : (
                          <Badge variant="secondary">{t("categories.inactive")}</Badge>
                        )}
                      </TableCell>
                      {canOperate ? <TableCell className="pr-5 text-right">{action(c)}</TableCell> : null}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="md:hidden">
            {loadFailure ? (
              <ErrorState
                kind={loadFailure.kind}
                {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
                title={t("categories.error")}
                retry
              />
            ) : categories.length === 0 ? (
              empty
            ) : (
              <ul className="divide-y">
                {categories.map((c) => (
                  <li key={c.id} className="space-y-1.5 px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium text-foreground">{c.label}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {c.active ? t("categories.products") : t("categories.inactive")} · {c.product_count}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t("categories.usedByLine", { fields: usedBy(c) ?? t("categories.nobody") })}
                    </p>
                    {canOperate ? <div>{action(c)}</div> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {canOperate && !loadFailure && categories.length > 0 ? (
            <div className="border-t px-5 py-3 text-xs text-muted-foreground">{t("categories.footer")}</div>
          ) : null}
        </DataTableShell>
      </section>
    </div>
  );
}
