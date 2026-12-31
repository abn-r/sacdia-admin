"use client";

import { useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { ChevronRight, Lock, Pencil } from "lucide-react";

import { ClubTypeMark } from "@/components/insurance/club-type-mark";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { InlineNotice } from "@/components/shared/inline-notice";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  InsuranceCoverageField,
  InsuranceYear,
} from "@/lib/api/insurance-coverage";
import { daysUntil, formatMxn, isoDay, unitCostNumber } from "@/lib/insurance/config";

const PAYMENT_ORDERS_HREF = "/dashboard/payment-orders";
export const INSURANCE_CONFIG_HREF = "/dashboard/insurance/config";

type Mode = "pick" | "read";

type FieldPriceTableProps = {
  fields: InsuranceCoverageField[];
  year: InsuranceYear;
  /** `pick`: a row opens that field to edit it (super-admin). `read`: a row opens a read-only sheet. */
  mode: Mode;
  canConfigurePaymentInstructions: boolean;
};

function clubTypesOf(fields: InsuranceCoverageField[]) {
  const seen = new Map<number, string>();
  for (const field of fields) {
    for (const price of field.prices) {
      if (!seen.has(price.club_type_id)) seen.set(price.club_type_id, price.club_type_name);
    }
  }
  return [...seen.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([id, name]) => ({ id, name }));
}

/** «Precio por campo»: every field of the actor's territory, one price per club type. */
export function InsuranceFieldPriceTable({
  fields,
  year,
  mode,
  canConfigurePaymentInstructions,
}: FieldPriceTableProps) {
  const t = useTranslations("insurance_config");
  const format = useFormatter();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const types = clubTypesOf(fields);
  const selected = fields.find((field) => field.local_field_id === selectedId) ?? null;

  const money = formatMxn;
  const day = (value: string) =>
    format.dateTime(isoDay(value), { dateStyle: "medium", timeZone: "UTC" });
  const left = (value: string) => {
    const days = daysUntil(value);
    return days >= 0 ? t("deadline.left", { count: days }) : t("deadline.passed");
  };

  const priceCell = (field: InsuranceCoverageField, typeId: number) => {
    const price = field.prices.find((item) => item.club_type_id === typeId);
    if (!price || price.clubs_count === 0) {
      return <span className="text-muted-foreground">{t("fields.noClubs")}</span>;
    }
    const cost = unitCostNumber(price.unit_cost);
    return cost !== null ? (
      <span className="tabular-nums">{money(cost)}</span>
    ) : (
      <StatusBadge intent="warning" label={t("noPrice")} />
    );
  };

  const deadlineCell = (field: InsuranceCoverageField) =>
    field.purchase_deadline ? (
      <span className="flex flex-col items-end">
        <span className="tabular-nums">{day(field.purchase_deadline)}</span>
        <span className="text-muted-foreground text-xs">
          {left(field.purchase_deadline)}
          {field.deadline_locked ? ` · ${t("fields.locked")}` : ""}
        </span>
      </span>
    ) : (
      <span className="text-muted-foreground">{t("mine.noDeadline")}</span>
    );

  const instructionsCell = (field: InsuranceCoverageField) =>
    field.has_payment_instructions ? (
      <span>{t("instructions.has")}</span>
    ) : (
      <StatusBadge intent="warning" label={t("instructions.missing")} />
    );

  const rowName = (field: InsuranceCoverageField) => (
    <>
      <span className="block font-medium">{field.name}</span>
      <span className="block text-muted-foreground text-xs">
        {t("clubsCount", { count: field.clubs_count })}
      </span>
    </>
  );

  const openControl = (field: InsuranceCoverageField, className: string) => {
    const label = t(mode === "pick" ? "fields.editField" : "fields.openField", {
      field: field.name,
    });
    return mode === "pick" ? (
      <Link
        href={`${INSURANCE_CONFIG_HREF}?local_field_id=${field.local_field_id}`}
        className={className}
        aria-label={label}
      >
        {rowName(field)}
      </Link>
    ) : (
      <button
        type="button"
        className={className}
        aria-label={label}
        onClick={() => setSelectedId(field.local_field_id)}
      >
        {rowName(field)}
      </button>
    );
  };

  const Chevron = mode === "pick" ? Pencil : ChevronRight;

  return (
    <section aria-labelledby="insurance-fields-h" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2
          id="insurance-fields-h"
          className="font-semibold text-base tracking-tight"
        >
          {t("fields.title")}{" "}
          <span className="font-normal text-muted-foreground tabular-nums">
            {year.label}
          </span>
        </h2>
        <p className="text-muted-foreground text-xs">{t("fields.subtitle")}</p>
      </div>

      <DataTableShell className="hidden md:block">
        <Table aria-labelledby="insurance-fields-h">
          <TableHeader>
            <TableRow>
              <TableHead className="text-muted-foreground text-xs">
                {t("fields.colField")}
              </TableHead>
              {types.map((type) => (
                <TableHead
                  key={type.id}
                  className="text-right text-muted-foreground text-xs"
                >
                  <span className="inline-flex justify-end">
                    <ClubTypeMark name={type.name} size={16} />
                  </span>
                </TableHead>
              ))}
              <TableHead className="text-right text-muted-foreground text-xs">
                {t("fields.colDeadline")}
              </TableHead>
              <TableHead className="text-muted-foreground text-xs">
                {t("fields.colInstructions")}
              </TableHead>
              <TableHead className="w-10">
                <span className="sr-only">{t("fields.colOpen")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fields.map((field) => (
              <TableRow key={field.local_field_id}>
                <TableCell>{openControl(field, "text-left hover:underline")}</TableCell>
                {types.map((type) => (
                  <TableCell key={type.id} className="text-right">
                    {priceCell(field, type.id)}
                  </TableCell>
                ))}
                <TableCell className="text-right">{deadlineCell(field)}</TableCell>
                <TableCell>{instructionsCell(field)}</TableCell>
                <TableCell>
                  <Chevron aria-hidden className="size-4 text-muted-foreground" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableShell>

      <ul className="divide-y rounded-xl bg-card shadow-card md:hidden">
        {fields.map((field) => (
          <li key={field.local_field_id} className="space-y-2 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              {openControl(field, "min-w-0 text-left")}
              <span className="shrink-0 text-right text-sm">
                {field.purchase_deadline ? (
                  <span className="tabular-nums">{day(field.purchase_deadline)}</span>
                ) : (
                  <span className="text-muted-foreground">{t("mine.noDeadline")}</span>
                )}
              </span>
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {field.prices
                .filter((price) => price.clubs_count > 0)
                .map((price) => {
                  const cost = unitCostNumber(price.unit_cost);
                  return (
                    <li key={price.club_type_id} className="flex items-center gap-1.5">
                      <ClubTypeMark name={price.club_type_name} size={14} />
                      {cost !== null ? (
                        <span className="tabular-nums">{money(cost)}</span>
                      ) : (
                        <span className="text-warning">{t("noPrice")}</span>
                      )}
                    </li>
                  );
                })}
            </ul>
            <p className="text-muted-foreground text-xs">
              {field.has_payment_instructions
                ? t("instructions.has")
                : t("instructions.missing")}
            </p>
          </li>
        ))}
      </ul>

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <SheetContent className="data-[side=right]:sm:max-w-md">
          {selected ? (
            <>
              <SheetHeader className="border-b px-6 py-5">
                <p className="text-muted-foreground text-xs">
                  {t("sheet.context", { year: year.label })}
                </p>
                <SheetTitle>{selected.name}</SheetTitle>
                <SheetDescription>
                  {t("sheet.description", { count: selected.clubs_count })}
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <ul className="divide-y rounded-xl bg-card shadow-card">
                  {selected.prices.map((price) => {
                    const cost = unitCostNumber(price.unit_cost);
                    return (
                      <li
                        key={price.club_type_id}
                        className="flex items-center gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <ClubTypeMark name={price.club_type_name} size={24} bold />
                          <p className="text-muted-foreground text-xs">
                            {price.clubs_count > 0
                              ? t("clubsCount", { count: price.clubs_count })
                              : t("mine.noClubs")}
                          </p>
                        </div>
                        {cost !== null ? (
                          <span className="font-semibold tabular-nums">{money(cost)}</span>
                        ) : price.clubs_count > 0 ? (
                          <StatusBadge intent="warning" label={t("noPrice")} />
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                <dl className="divide-y rounded-xl bg-card text-sm shadow-card">
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <dt className="text-muted-foreground">{t("mine.deadlineLabel")}</dt>
                    <dd className="text-right">{deadlineCell(selected)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <dt className="text-muted-foreground">{t("instructions.title")}</dt>
                    <dd className="text-right">{instructionsCell(selected)}</dd>
                  </div>
                </dl>
                {!selected.has_payment_instructions && canConfigurePaymentInstructions ? (
                  <InlineNotice>
                    <Link
                      href={PAYMENT_ORDERS_HREF}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {t("instructions.linkAdd")}
                    </Link>
                  </InlineNotice>
                ) : null}
              </div>
              <p className="flex items-start gap-1.5 border-t px-6 py-4 text-muted-foreground text-xs">
                <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                <span>{t("who")}</span>
              </p>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </section>
  );
}
