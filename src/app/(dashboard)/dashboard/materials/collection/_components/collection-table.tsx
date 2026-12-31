import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, ChevronRight } from "lucide-react";
import { formatMaterialsMoney, maskClabe, SHORT_DATE } from "@/components/materials/format";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { materialsCollectionHref } from "@/lib/materials/routes";
import type { MaterialCollectionItem } from "@/lib/types/materials";

export function AccountChip({ status }: { status: MaterialCollectionItem["account_status"] }) {
  const t = useTranslations("materials.collection.chip");
  return status === "ready" ? (
    <Badge variant="soft-success">
      <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
      {t("ready")}
    </Badge>
  ) : (
    <Badge variant="soft-warning">
      <AlertTriangle data-icon="inline-start" aria-hidden="true" />
      {t("missing")}
    </Badge>
  );
}

/** Whatever the reader may see of a CLABE in the table: always «•••• 1234». */
function tableClabe(item: MaterialCollectionItem): string {
  const clabe = item.account?.clabe ?? "";
  if (!clabe) return "";
  return clabe.includes("•") ? clabe : maskClabe(clabe.replace(/\s+/g, ""));
}

/** Several fields in reach: one row per field, those without an account first (K1 order). */
export function CollectionTable({ items }: { items: MaterialCollectionItem[] }) {
  const t = useTranslations("materials.collection");
  const format = useFormatter();
  const date = (iso: string | null | undefined) => (iso ? format.dateTime(new Date(iso), SHORT_DATE) : "—");
  const source = (item: MaterialCollectionItem) =>
    item.account ? (item.account.source === "materials" ? t("table.sourceMaterials") : t("table.sourceField")) : "—";

  return (
    <section aria-label={t("table.label")}>
      <DataTableShell>
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">{t("table.field")}</TableHead>
                <TableHead>{t("table.account")}</TableHead>
                <TableHead>{t("table.source")}</TableHead>
                <TableHead>{t("table.bank")}</TableHead>
                <TableHead>{t("table.clabe")}</TableHead>
                <TableHead className="text-right">{t("table.shipping")}</TableHead>
                <TableHead className="text-right">{t("table.updated")}</TableHead>
                <TableHead className="pr-5 text-right">
                  <span className="sr-only">{t("table.open")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const href = materialsCollectionHref(item.local_field.local_field_id);
                return (
                  <TableRow key={item.local_field.local_field_id} data-field-id={item.local_field.local_field_id}>
                    <TableCell className="pl-5">
                      <Link
                        href={href}
                        className="font-medium text-foreground underline-offset-4 hover:underline"
                        aria-label={t("table.rowLabel", { field: item.local_field.name, status: item.account_status })}
                      >
                        {item.local_field.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <AccountChip status={item.account_status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{source(item)}</TableCell>
                    <TableCell>{item.account?.bank_name || "—"}</TableCell>
                    <TableCell className="tabular-nums">{tableClabe(item) || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMaterialsMoney(item.envio_centavos_default)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {date(item.updated_at)}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <Link
                        href={href}
                        tabIndex={-1}
                        aria-hidden="true"
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                      >
                        <ChevronRight className="size-4" />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <ul className="divide-y md:hidden">
          {items.map((item) => (
            <li key={item.local_field.local_field_id}>
              <Link
                href={materialsCollectionHref(item.local_field.local_field_id)}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-3 outline-none focus-visible:bg-muted"
              >
                <span className="truncate font-medium text-foreground">{item.local_field.name}</span>
                <AccountChip status={item.account_status} />
                <span className="truncate text-xs text-muted-foreground tabular-nums">
                  {item.account
                    ? [source(item), tableClabe(item)].filter(Boolean).join(" · ")
                    : t("table.noAccount")}
                </span>
                <span className="text-right text-xs text-muted-foreground tabular-nums">
                  {t("table.shippingShort", { amount: formatMaterialsMoney(item.envio_centavos_default) })}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-1 border-t px-5 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>{t("footer.order")}</span>
          <span>{t("footer.tap")}</span>
        </div>
      </DataTableShell>
    </section>
  );
}
