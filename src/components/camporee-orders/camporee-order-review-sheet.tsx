"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CheckCircle2,
  AlertCircle,
  Download,
  FileImage,
  Package,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/ui/status-badge";
import { ReasonDialog } from "@/components/shared/reason-dialog";
import {
  approveCamporeeOrder,
  authorizeCamporeeOrderWithoutProof,
  canDeliverToSection,
  canVisualizeDistribution,
  deliverCamporeeOrderToSection,
  downloadCamporeeOrderPdf,
  getCamporeeOrderProofDownload,
  rejectCamporeeOrder,
  type CamporeeOrder,
} from "@/lib/api/camporee-orders";
import { getCamporeeOrderUiErrorMessage } from "@/components/camporee-orders/camporee-order-errors";
import {
  formatCentavos,
  formatDateTime,
} from "@/components/camporee-orders/camporee-order-format";
import {
  CAMPOREE_ORDER_DISTRIBUTION_INTENT,
  CAMPOREE_ORDER_STATUS_INTENT,
} from "@/components/camporee-orders/camporee-order-status";
import type { OrderDirectory } from "@/components/camporee-orders/use-order-directory";

export type OrderActionKind = "approve" | "reject" | "authorize" | "deliver";

interface CamporeeOrderReviewSheetProps {
  order: CamporeeOrder | null;
  directory: OrderDirectory;
  canReview: boolean;
  canAuthorize: boolean;
  canDeliver: boolean;
  /** True when another order of the same view will open after the action. */
  hasNext: boolean;
  /** Rejection reason typed in this session; wins over the API's until reload. */
  rejectReason?: string | null;
  onClose: () => void;
  onActed: (
    kind: OrderActionKind,
    result: CamporeeOrder,
    reason?: string,
  ) => void;
}

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-medium text-sm">{title}</h3>
        {hint ? <span className="text-muted-foreground text-xs">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-3 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right">{value}</span>
    </div>
  );
}

export function CamporeeOrderReviewSheet({
  order,
  directory,
  canReview,
  canAuthorize,
  canDeliver,
  hasNext,
  rejectReason = null,
  onClose,
  onActed,
}: CamporeeOrderReviewSheetProps) {
  const t = useTranslations("camporee_orders");
  const [acting, setActing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [dialog, setDialog] = useState<"reject" | "authorize" | null>(null);

  // Dialog state belongs to one order: reset when the sheet moves to the next.
  const [forId, setForId] = useState<string | null>(null);
  const currentId = order?.camporee_order_id ?? null;
  if (forId !== currentId) {
    setForId(currentId);
    setDialog(null);
    setActing(false);
  }

  const run = async (
    kind: OrderActionKind,
    action: () => Promise<CamporeeOrder>,
    toastKey: "approved" | "rejected" | "authorized" | "delivered",
    reason?: string,
  ): Promise<boolean> => {
    setActing(true);
    try {
      const result = await action();
      const folio = order?.folio_reference ?? "";
      const messages = {
        approved: t("inbox.toasts.approved", { folio }),
        rejected: t("inbox.toasts.rejected", { folio }),
        authorized: t("inbox.toasts.authorized", { folio }),
        delivered: t("inbox.toasts.delivered", { folio }),
      };
      toast.success(messages[toastKey]);
      onActed(kind, result, reason);
      return true;
    } catch (error) {
      toast.error(getCamporeeOrderUiErrorMessage(error, t));
      return false;
    } finally {
      setActing(false);
    }
  };

  const openProof = async () => {
    if (!order) return;
    try {
      const download = await getCamporeeOrderProofDownload(order.camporee_order_id);
      window.open(download.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(getCamporeeOrderUiErrorMessage(error, t, "toasts.downloadFailed"));
    }
  };

  const downloadPdf = async () => {
    if (!order) return;
    setDownloadingPdf(true);
    try {
      const blob = await downloadCamporeeOrderPdf(order.camporee_order_id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `pedido-${order.folio_reference}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(getCamporeeOrderUiErrorMessage(error, t, "toasts.downloadFailed"));
    } finally {
      setDownloadingPdf(false);
    }
  };

  const renderBody = (o: CamporeeOrder) => {
    const total = formatCentavos(o.total_centavos, o.currency);
    const issuer = directory.issuerName(o);
    const section = directory.sectionName(o);
    const club = directory.clubName(o);
    const reason = rejectReason ?? o.rejection_reason ?? null;
    const collects = o.bank_name
      ? [o.bank_name, o.bank_holder].filter(Boolean).join(" · ")
      : o.cash_instructions;
    return (
      <div className="space-y-6 px-6 py-5">
        {o.status === "PROOF_REJECTED" ? (
          <div
            role="note"
            className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
            <p>
              {reason ? (
                <>
                  <b className="font-medium">{t("inbox.sheet.rejectReason")}</b> {reason}
                </>
              ) : (
                t("inbox.sheet.rejectedNoReason")
              )}
            </p>
          </div>
        ) : null}

        {o.authorized_without_proof ? (
          <div role="note" className="rounded-lg bg-muted px-3 py-2.5 text-sm">
            <b className="font-medium">{t("detail.authorizedWithoutProof")}:</b>{" "}
            {o.authorization_reason ?? "—"}
          </div>
        ) : null}

        {o.status === "PROOF_SUBMITTED" ? (
          <Block title={t("detail.proof")}>
            <div className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <FileImage className="size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <b className="block truncate font-medium">
                  {t("inbox.sheet.proofFile", { folio: o.folio_reference })}
                </b>
                <span className="text-muted-foreground text-xs">
                  {t("inbox.sheet.proofUploaded", {
                    date: formatDateTime(o.modified_at),
                  })}
                </span>
              </span>
              <Button type="button" size="sm" variant="secondary" onClick={() => void openProof()}>
                {t("inbox.sheet.viewProof")}
              </Button>
            </div>
            <p className="text-muted-foreground text-sm">
              {t.rich("inbox.sheet.compareHint", {
                total,
                b: (chunks) => (
                  <b className="font-medium text-foreground tabular-nums">{chunks}</b>
                ),
              })}
            </p>
          </Block>
        ) : null}

        <Block
          title={t("detail.namedLines")}
          hint={t("inbox.sheet.linesHint", { count: o.lines.length })}
        >
          <div className="divide-y rounded-lg border">
            {o.lines.map((line) => {
              const extras = [
                line.option_label_snapshot
                  ? t("inbox.sheet.size", { size: line.option_label_snapshot })
                  : null,
                line.qty > 1 ? t("inbox.sheet.pieces", { count: line.qty }) : null,
              ].filter(Boolean);
              return (
                <div
                  key={line.camporee_order_line_id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-3 py-2 text-sm"
                >
                  <b className="truncate font-medium">{line.beneficiary_name_snapshot}</b>
                  <b className="font-medium tabular-nums">
                    {formatCentavos(line.line_total_centavos, o.currency)}
                  </b>
                  <span className="text-muted-foreground">
                    {[line.product_title_snapshot, ...extras].join(" · ")}
                  </span>
                  {canVisualizeDistribution(o.status) ? (
                    <span className="text-right text-muted-foreground text-xs">
                      {line.delivered_to_member_at
                        ? formatDateTime(line.delivered_to_member_at)
                        : t("detail.pendingMemberDelivery")}
                    </span>
                  ) : null}
                </div>
              );
            })}
            <div className="flex items-center justify-between bg-muted/40 px-3 py-2 font-medium text-sm">
              <span>{t("detail.total")}</span>
              <span className="tabular-nums">{total}</span>
            </div>
          </div>
        </Block>

        <Block title={t("inbox.sheet.orderBlock")}>
          <div className="divide-y rounded-lg border">
            <Row label={t("inbox.sheet.issuedBy")} value={issuer ?? "—"} />
            <Row
              label={t("inbox.sheet.section")}
              value={section ? `${club} · ${section}` : club}
            />
            <Row label={t("detail.issued")} value={formatDateTime(o.created_at)} />
            <Row label={t("detail.expires")} value={formatDateTime(o.expires_at)} />
            {collects ? <Row label={t("inbox.sheet.collects")} value={collects} /> : null}
            {canVisualizeDistribution(o.status) ? (
              <Row
                label={t("detail.distributionStatus")}
                value={
                  <StatusBadge
                    intent={CAMPOREE_ORDER_DISTRIBUTION_INTENT[o.distribution_status] ?? "neutral"}
                    label={t(`distribution.${o.distribution_status}`)}
                    size="sm"
                  />
                }
              />
            ) : null}
          </div>
          {canVisualizeDistribution(o.status) ? (
            <p className="text-muted-foreground text-sm">{t("inbox.sheet.deliveredNote")}</p>
          ) : null}
        </Block>
      </div>
    );
  };

  const renderFooter = (o: CamporeeOrder) => {
    const note = hasNext ? t("inbox.sheet.opensNext") : null;
    const authorizeBtn = (variant: "secondary" | "ghost") => (
      <Button
        type="button"
        variant={variant}
        disabled={acting}
        onClick={() => setDialog("authorize")}
      >
        {t("inbox.sheet.authorize")}
      </Button>
    );
    let actions: React.ReactNode = null;
    if (o.status === "PROOF_SUBMITTED" && canReview) {
      actions = (
        <>
          {canAuthorize ? authorizeBtn("ghost") : null}
          <Button
            type="button"
            variant="secondary"
            disabled={acting}
            onClick={() => setDialog("reject")}
          >
            {t("inbox.sheet.reject")}
          </Button>
          <Button
            type="button"
            loading={acting}
            onClick={() =>
              void run("approve", () => approveCamporeeOrder(o.camporee_order_id), "approved")
            }
          >
            <CheckCircle2 className="size-4" aria-hidden />
            {t("inbox.sheet.approve")}
          </Button>
        </>
      );
    } else if (
      (o.status === "ISSUED" || o.status === "PROOF_REJECTED") &&
      canAuthorize
    ) {
      actions = authorizeBtn("secondary");
    } else if (canDeliverToSection(o.status) && canDeliver) {
      actions = (
        <Button
          type="button"
          loading={acting}
          onClick={() =>
            void run("deliver", () => deliverCamporeeOrderToSection(o.camporee_order_id), "delivered")
          }
        >
          <Package className="size-4" aria-hidden />
          {t("inbox.sheet.deliver")}
        </Button>
      );
    }

    return (
      <SheetFooter className="flex-row flex-wrap items-center justify-end gap-2 border-t px-6 py-4">
        {actions ? (
          <>
            <span className="mr-auto text-muted-foreground text-sm">{note}</span>
            {actions}
          </>
        ) : (
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("inbox.sheet.close")}
          </Button>
        )}
      </SheetFooter>
    );
  };

  const logo = order ? directory.sectionLogo(order) : null;

  return (
    <>
      <Sheet open={order != null} onOpenChange={(next) => (!next ? onClose() : undefined)}>
        <SheetContent className="flex h-full data-[side=right]:w-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:sm:max-w-xl">
          <SheetHeader className="border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2 pr-8">
              {logo ? (
                <Image src={logo} alt="" width={28} height={28} className="size-7 shrink-0 object-contain" />
              ) : null}
              <span className="truncate">
                {order ? directory.clubName(order) : "…"}
              </span>
            </SheetTitle>
            <SheetDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono tabular-nums">{order?.folio_reference ?? ""}</span>
              {order && directory.camporeeName(order) ? (
                <span>· {directory.camporeeName(order)}</span>
              ) : null}
              {order ? (
                <StatusBadge
                  intent={CAMPOREE_ORDER_STATUS_INTENT[order.status] ?? "neutral"}
                  label={t(`status.${order.status}`)}
                  size="sm"
                />
              ) : null}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {order ? (
              <>
                {renderBody(order)}
                <div className="px-6 pb-5">
                  <Button
                    loading={downloadingPdf}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void downloadPdf()}
                  >
                    <Download className="size-4" aria-hidden />
                    {t("detail.downloadPdf")}
                  </Button>
                </div>
              </>
            ) : null}
          </div>

          {order ? renderFooter(order) : null}
        </SheetContent>
      </Sheet>

      {order ? (
        <>
          <ReasonDialog
            open={dialog === "reject"}
            onOpenChange={(next) => !next && setDialog(null)}
            title={t("inbox.reject.title", { folio: order.folio_reference })}
            description={t("inbox.reject.description")}
            label={t("inbox.reject.label")}
            placeholder={t("detail.rejectPlaceholder")}
            confirmLabel={t("inbox.reject.confirm")}
            pending={acting}
            onConfirm={async (reason) => {
              const ok = await run(
                "reject",
                () => rejectCamporeeOrder(order.camporee_order_id, reason),
                "rejected",
                reason,
              );
              if (ok) setDialog(null);
            }}
          />
          <ReasonDialog
            open={dialog === "authorize"}
            onOpenChange={(next) => !next && setDialog(null)}
            title={t("inbox.authorize.title", { folio: order.folio_reference })}
            description={t("inbox.authorize.description", {
              amount: formatCentavos(order.total_centavos, order.currency),
            })}
            label={t("inbox.authorize.label")}
            placeholder={t("detail.authorizePlaceholder")}
            confirmLabel={t("inbox.authorize.confirm")}
            tone="default"
            pending={acting}
            onConfirm={async (reason) => {
              const ok = await run(
                "authorize",
                () => authorizeCamporeeOrderWithoutProof(order.camporee_order_id, reason),
                "authorized",
              );
              if (ok) setDialog(null);
            }}
          />
        </>
      ) : null}
    </>
  );
}
