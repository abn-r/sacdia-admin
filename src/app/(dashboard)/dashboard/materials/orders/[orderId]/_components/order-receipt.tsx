"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ExternalLink, FileText } from "lucide-react";
import { DATE_TIME, formatBytes, SHORT_DATE } from "@/components/materials/format";
import { MoneyFormat } from "@/components/materials/money-format";
import { PdfInlineViewer } from "@/components/shared/pdf-inline-viewer";
import { Button } from "@/components/ui/button";
import type { ComprobanteV2 } from "@/lib/types/materials";

/** Pending receipt first; the older ones fold under «N envíos anteriores». */
export function splitReceipts(receipts: readonly ComprobanteV2[]) {
  const sorted = [...receipts].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const current = sorted.find((r) => r.status === "pendiente") ?? null;
  const older = sorted.filter((r) => r !== current);
  return { current, older, sent: sorted.length };
}

function ReceiptPreview({ receipt, folio }: { receipt: ComprobanteV2; folio: string }) {
  const t = useTranslations("materials.order.receipt");
  if (!receipt.signed_url) {
    return <p className="rounded-lg bg-muted px-4 py-6 text-center text-sm text-muted-foreground">{t("noPreview")}</p>;
  }
  if (receipt.mime_type === "application/pdf") {
    return <PdfInlineViewer src={receipt.signed_url} title={t("previewLabel", { folio })} className="h-96" />;
  }
  return (
    // Signed R2 URL with a 15-minute TTL: next/image would cache it past expiry.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={receipt.signed_url}
      alt={t("previewLabel", { folio })}
      className="max-h-96 w-full rounded-lg bg-muted object-contain"
    />
  );
}

export function OrderReceipt({ receipts, folio }: { receipts: readonly ComprobanteV2[]; folio: string }) {
  const t = useTranslations("materials.order.receipt");
  const format = useFormatter();
  const { current, older, sent } = splitReceipts(receipts);
  if (sent === 0) return null;

  const statesSummary = older.map((r) => t(`status.${r.status}`).toLowerCase()).join(", ");

  const olderList = (
    <ul className="divide-y">
      {older.map((r) => (
        <li key={r.id} className="space-y-1 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">
              {t(`status.${r.status}`)} · <MoneyFormat centavos={r.monto_centavos} className="tabular-nums" />
            </span>
            <span className="text-muted-foreground tabular-nums">{format.dateTime(new Date(r.created_at), DATE_TIME)}</span>
          </div>
          {r.status === "rechazado" && r.reject_reason ? (
            <p className="text-sm text-muted-foreground">
              {t("reason")} «{r.reject_reason}»{r.validated_by_name ? ` · ${t("rejectedBy", { name: r.validated_by_name })}` : ""}
            </p>
          ) : null}
          {r.status === "aprobado" && r.validated_by_name ? (
            <p className="text-sm text-muted-foreground">{t("approvedBy", { name: r.validated_by_name })}</p>
          ) : null}
          {r.signed_url ? (
            <Button asChild variant="link" size="sm" className="h-auto px-0">
              <a href={r.signed_url} target="_blank" rel="noopener noreferrer">
                <FileText data-icon="inline-start" aria-hidden="true" />
                {t("viewFile")}
              </a>
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-labelledby="order-receipt-heading" className="space-y-3">
      <h2 id="order-receipt-heading" className="font-semibold text-base tracking-tight">
        {current ? t("pendingTitle") : t("listTitle", { count: sent })}{" "}
        {current && sent > 1 ? <span className="font-normal text-muted-foreground">{t("nth", { count: sent })}</span> : null}
      </h2>
      {current ? (
        <div className="space-y-3 rounded-xl bg-card p-4 shadow-card">
          <ReceiptPreview receipt={current} folio={folio} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
            <span>
              {t("meta", {
                file: current.file_name,
                size: formatBytes(current.size_bytes),
                name: current.uploaded_by_name ?? t("someone"),
                date: format.dateTime(new Date(current.created_at), SHORT_DATE),
              })}
            </span>
            {current.signed_url ? (
              <Button asChild variant="ghost" size="sm">
                <a href={current.signed_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink data-icon="inline-start" aria-hidden="true" />
                  {t("viewLarge")}
                </a>
              </Button>
            ) : null}
          </div>
          {older.length > 0 ? (
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground">
                {t("older", { count: older.length, states: statesSummary })}
              </summary>
              {olderList}
            </details>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl bg-card px-4 shadow-card">{olderList}</div>
      )}
    </section>
  );
}
