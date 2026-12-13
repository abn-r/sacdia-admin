"use client";

import { useFormatter, useTranslations } from "next-intl";
import { DATE_TIME } from "@/components/materials/format";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { ComprobanteV2, OrdenV2 } from "@/lib/types/materials";

type Entry = { key: string; label: string; at: string; who: string | null; extra?: string | null };

/** Every state the order went through, oldest first. Only the states it reached. */
export function orderHistory(
  order: OrdenV2,
  receipts: readonly ComprobanteV2[],
  labels: (key: string) => string,
): Entry[] {
  const a = order.actors;
  const entries: Entry[] = [
    { key: "created", label: labels("created"), at: order.created_at, who: a?.created?.name ?? order.director?.nombre ?? null },
  ];
  if (order.approved_at) {
    entries.push({ key: "approved", label: labels("approved"), at: order.approved_at, who: a?.approved?.name ?? null });
  }
  for (const r of receipts) {
    entries.push({ key: `up-${r.id}`, label: labels("receiptUploaded"), at: r.created_at, who: r.uploaded_by_name ?? null });
    if (r.status === "rechazado" && r.validated_at) {
      entries.push({
        key: `rej-${r.id}`,
        label: labels("receiptRejected"),
        at: r.validated_at,
        who: r.validated_by_name ?? null,
        extra: r.reject_reason,
      });
    }
    if (r.status === "aprobado" && r.validated_at) {
      entries.push({ key: `ok-${r.id}`, label: labels("receiptApproved"), at: r.validated_at, who: r.validated_by_name ?? null });
    }
  }
  if (order.paid_at && !receipts.some((r) => r.status === "aprobado")) {
    entries.push({ key: "paid", label: labels("paid"), at: order.paid_at, who: a?.validated?.name ?? null });
  }
  if (order.delivered_at) {
    entries.push({ key: "delivered", label: labels("delivered"), at: order.delivered_at, who: a?.delivered?.name ?? null });
  }
  if (order.cancelled_at) {
    entries.push({
      key: "cancelled",
      label: order.refund_pending || order.refund_done_at ? `${labels("cancelled")} · ${labels("refundPendingExtra")}` : labels("cancelled"),
      at: order.cancelled_at,
      who: a?.cancelled?.name ?? null,
      extra: order.cancel_reason,
    });
  }
  if (order.refund_done_at) {
    entries.push({ key: "refund", label: labels("refundDone"), at: order.refund_done_at, who: a?.refund_done?.name ?? null });
  }
  return entries.sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
}

/** «Ver estados»: the full list lives here, never on the page. */
export function StatesSheet({ order, receipts }: { order: OrdenV2; receipts: readonly ComprobanteV2[] }) {
  const t = useTranslations("materials.order");
  const format = useFormatter();
  const folio = order.folio_referencia ?? order.id.slice(0, 8);
  const entries = orderHistory(order, receipts, (key) => t(`statesSheet.${key}` as never));

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="link" size="sm" className="h-auto px-0">
          {t("rail.viewStates")}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetDescription>{t("statesSheet.context", { field: order.local_field.name ?? "" })}</SheetDescription>
          <SheetTitle className="font-semibold tracking-tight">{t("statesSheet.title", { folio })}</SheetTitle>
        </SheetHeader>
        <ol aria-label={t("statesSheet.label")} className="space-y-4 px-4">
          {entries.map((e) => (
            <li key={e.key} className="space-y-0.5">
              <p className="font-medium">{e.label}</p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {format.dateTime(new Date(e.at), DATE_TIME)}
                {e.who ? ` · ${e.who}` : ""}
              </p>
              {e.extra ? <p className="text-sm text-muted-foreground">«{e.extra}»</p> : null}
            </li>
          ))}
        </ol>
        <p className="px-4 pb-4 text-xs text-muted-foreground">{t("statesSheet.note")}</p>
      </SheetContent>
    </Sheet>
  );
}
