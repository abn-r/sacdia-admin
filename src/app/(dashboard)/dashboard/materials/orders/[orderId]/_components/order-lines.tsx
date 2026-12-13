"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { MoneyFormat } from "@/components/materials/money-format";
import { QuietNote } from "@/components/materials/quiet-note";
import { Segmented } from "@/components/shared/segmented";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  linePieces,
  linesThatFit,
  MATERIALS_LOW_STOCK_MAX,
  shortLines,
} from "@/lib/materials/order-state";
import type { OrdenLineV2, OrdenV2 } from "@/lib/types/materials";
import { cn } from "@/lib/utils";

type Availability = "disponible" | "parcial" | "agotado";

export type LineChange = { lineId: string; disponibilidad: Availability; qty_disponible?: number };

export function lineName(line: OrdenLineV2): string {
  const title = line.product?.title ?? line.product_id.slice(0, 8);
  return line.variant_option ? `${title} (${line.variant_option.label})` : title;
}

/**
 * «Partidas»: the lines of the order. While the order is in review and the
 * viewer operates, each line carries its availability control (saved at once).
 */
export function OrderLines({
  order,
  editable,
  busyLineIds,
  onChangeLine,
  onMarkFit,
  markingFit,
}: {
  order: OrdenV2;
  editable: boolean;
  busyLineIds: ReadonlySet<string>;
  onChangeLine: (change: LineChange) => void;
  onMarkFit: () => void;
  markingFit: boolean;
}) {
  const t = useTranslations("materials.order.lines");
  const tChips = useTranslations("materials.order.chips");
  const review = order.estado === "en_revision";
  const unresolved = order.lines.filter((l) => l.disponibilidad === "pendiente").length;
  const fit = editable ? linesThatFit(order.lines) : [];
  const short = new Set(editable ? shortLines(order.lines).map((l) => l.id) : []);
  const ordered = order.lines.reduce((sum, l) => sum + l.qty, 0);
  const pieces = order.lines.reduce((sum, l) => sum + linePieces(l), 0);
  const envio = order.entrega === "envio";

  const stockCell = (line: OrdenLineV2) => {
    const have = line.stock_today;
    if (typeof have !== "number") return <span className="text-muted-foreground">—</span>;
    if (have === 0)
      return (
        <Badge variant="soft-destructive">
          <AlertCircle data-icon="inline-start" aria-hidden="true" />
          {tChips("soldOut")}
        </Badge>
      );
    if (have <= MATERIALS_LOW_STOCK_MAX)
      return <Badge variant="soft-warning">{tChips("low", { count: have })}</Badge>;
    return <span className="tabular-nums">{have}</span>;
  };

  const readText = (line: OrdenLineV2) =>
    line.disponibilidad === "parcial"
      ? t("partialOf", { count: line.qty_disponible ?? 0, qty: line.qty })
      : t(`avail.${line.disponibilidad as Availability | "pendiente"}`);

  return (
    <section aria-labelledby="order-lines-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="order-lines-heading" tabIndex={-1} className="font-semibold text-base tracking-tight outline-none">
          {t("title")}{" "}
          <span className="font-normal text-muted-foreground tabular-nums">
            {t("meta", { count: order.lines.length, pieces: ordered })}
          </span>
        </h2>
        {editable ? (
          <div className="flex flex-wrap items-center gap-3">
            {unresolved > 0 ? (
              <span className="text-sm font-medium text-warning-foreground dark:text-warning">
                {t("unresolved", { count: unresolved, total: order.lines.length })}
              </span>
            ) : null}
            {fit.length > 0 ? (
              <Button type="button" variant="ghost" size="sm" onClick={onMarkFit} disabled={markingFit} loading={markingFit}>
                <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
                {t("markFit", { count: fit.length })}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl bg-card shadow-card">
        <Table aria-label={t("label")}>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">{t("columns.product")}</TableHead>
              <TableHead className="text-right">{t("columns.ordered")}</TableHead>
              {review ? <TableHead className="w-24 text-right whitespace-normal">{t("columns.stockToday")}</TableHead> : null}
              <TableHead>{t("columns.availability")}</TableHead>
              <TableHead className="text-right">{t("columns.price")}</TableHead>
              <TableHead className="pr-4 text-right">{t("columns.amount")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.lines.map((line) => {
              const out = line.disponibilidad === "agotado";
              const sku = [line.product?.sku, line.variant_option?.label, line.product?.category_label]
                .filter(Boolean)
                .join(" · ");
              return (
                <TableRow key={line.id} data-line-id={line.id} className={cn(out && "text-muted-foreground")}>
                  <TableCell className="pl-4 align-top whitespace-normal">
                    <div className="flex min-w-36 flex-col">
                      <span className={cn("font-medium", !out && "text-foreground")}>
                        {line.product?.title ?? line.product_id.slice(0, 8)}
                      </span>
                      {sku ? <span className="text-xs text-muted-foreground">{sku}</span> : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-right align-top tabular-nums">{line.qty}</TableCell>
                  {review ? <TableCell className="text-right align-top">{stockCell(line)}</TableCell> : null}
                  <TableCell className="align-top whitespace-normal">
                    {editable ? (
                      <LineAvailability
                        line={line}
                        short={short.has(line.id)}
                        busy={busyLineIds.has(line.id)}
                        onChange={onChangeLine}
                      />
                    ) : (
                      <span>{readText(line)}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right align-top tabular-nums">
                    <MoneyFormat centavos={line.price_centavos} />
                  </TableCell>
                  <TableCell className="pr-4 text-right align-top tabular-nums">
                    <MoneyFormat centavos={line.line_total_centavos} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <dl className="ml-auto grid max-w-sm gap-1 border-t px-4 py-3 text-sm">
          <div className="flex justify-between gap-4 text-muted-foreground">
            <dt>{t("subtotal", { pieces })}</dt>
            <dd className="tabular-nums">
              <MoneyFormat centavos={order.subtotal_centavos} />
            </dd>
          </div>
          <div className="flex justify-between gap-4 text-muted-foreground">
            <dt>{envio ? t("shippingFrozen") : t("shipping")}</dt>
            <dd className="tabular-nums">
              {envio ? <MoneyFormat centavos={order.envio_centavos} /> : t("notApplicable")}
            </dd>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-4 border-t pt-2">
            <dt className="text-muted-foreground">{t("total")}</dt>
            <dd className="font-semibold text-xl tabular-nums">
              <MoneyFormat centavos={order.total_centavos} />
            </dd>
          </div>
        </dl>
      </div>
      {editable ? <QuietNote>{t("saveHint")}</QuietNote> : null}
    </section>
  );
}

function LineAvailability({
  line,
  short,
  busy,
  onChange,
}: {
  line: OrdenLineV2;
  short: boolean;
  busy: boolean;
  onChange: (change: LineChange) => void;
}) {
  const t = useTranslations("materials.order.lines");
  const product = line.product?.title ?? "";
  const current = line.disponibilidad === "pendiente" ? null : (line.disponibilidad as Availability);
  const max = line.qty - 1;
  const [draft, setDraft] = useState(String(line.qty_disponible ?? ""));
  const [invalid, setInvalid] = useState(false);
  const [seen, setSeen] = useState(line.qty_disponible);
  if (seen !== line.qty_disponible) {
    setSeen(line.qty_disponible);
    setDraft(String(line.qty_disponible ?? ""));
    setInvalid(false);
  }

  function pick(value: Availability) {
    if (value === current && value !== "parcial") return;
    if (value === "parcial") {
      const prev = line.qty_disponible;
      const qty = prev && prev >= 1 && prev <= max ? prev : max;
      onChange({ lineId: line.id, disponibilidad: "parcial", qty_disponible: qty });
      return;
    }
    onChange({ lineId: line.id, disponibilidad: value });
  }

  function commitPartial() {
    const n = Number(draft);
    if (!Number.isInteger(n) || n < 1 || n > max) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (n !== line.qty_disponible) onChange({ lineId: line.id, disponibilidad: "parcial", qty_disponible: n });
  }

  const hintId = `line-hint-${line.id}`;
  const pieces = linePieces(line);

  return (
    <div className="flex flex-col gap-1.5">
      <Segmented<Availability | "none">
        label={t("availabilityOf", { product })}
        size="sm"
        disabled={busy}
        value={current ?? "none"}
        onChange={(value) => {
          if (value !== "none") pick(value);
        }}
        options={[
          { value: "disponible", label: t("avail.disponible") },
          { value: "parcial", label: t("avail.parcial"), disabled: line.qty < 2 },
          { value: "agotado", label: t("avail.agotado") },
        ]}
      />
      {current === "parcial" ? (
        <label className="flex items-center gap-2 text-sm">
          {t("partialThere")}
          <Input
            inputMode="numeric"
            className="h-8 w-16 tabular-nums"
            value={draft}
            aria-label={t("partialLabel", { product })}
            aria-invalid={invalid || undefined}
            aria-describedby={hintId}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitPartial}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitPartial();
              }
            }}
          />
          {t("partialOfQty", { qty: line.qty })}
        </label>
      ) : null}
      {current === null ? (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-warning-foreground dark:text-warning">
          <Clock className="size-3" aria-hidden="true" />
          {t("avail.pendiente")}
        </span>
      ) : null}
      {invalid ? (
        <p id={hintId} role="alert" className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="size-3" aria-hidden="true" />
          {t("partialError", { max, qty: line.qty })}
        </p>
      ) : short ? (
        <p id={hintId} className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="size-3" aria-hidden="true" />
          {t("short", { asked: pieces, have: line.stock_today ?? 0 })}
        </p>
      ) : current === "parcial" ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {t("partialHint", { max })}
        </p>
      ) : null}
    </div>
  );
}
