"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, Copy, Eye, Lock, Package, Truck, XCircle } from "lucide-react";
import { formatClabe, formatMaterialsMoney, LONG_DATE, SHORT_DATE } from "@/components/materials/format";
import { MoneyFormat } from "@/components/materials/money-format";
import { LateChip, MatchChip, RefundDoneChip, RefundPendingChip } from "@/components/materials/order-chips";
import { PaymentSheetPrintButton } from "@/components/materials/payment-sheet-print-button";
import { QuietNote } from "@/components/materials/quiet-note";
import { SectionLogo } from "@/components/materials/section-logo";
import { StatusBadge } from "@/components/materials/status-badge";
import { useMaterialsErrorMessage } from "@/components/materials/use-materials-error";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  approveOrder,
  approveReceipt,
  cancelOrder,
  deliverOrder,
  getOrderV2,
  listOrdersV2,
  listReceiptsV2,
  patchOrderLine,
  patchOrderLines,
  rejectReceipt,
} from "@/lib/api/materials";
import { describeMaterialsError, materialsErrorCode } from "@/lib/materials/errors";
import {
  approveBlock,
  daysSince,
  isLate,
  linePieces,
  linesThatFit,
  orderNextStep,
  REASON_MAX,
  REJECT_REASON_MIN,
  shortLines,
} from "@/lib/materials/order-state";
import { materialOrdersHref, materialOrderHref, materialsCollectionHref } from "@/lib/materials/routes";
import type { ComprobanteV2, MaterialTodoStep, OrdenV2 } from "@/lib/types/materials";
import { CancelOrderDialog } from "./cancel-dialog";
import { lineName, OrderLines, type LineChange } from "./order-lines";
import { OrderReceipt, splitReceipts } from "./order-receipt";
import { StatesSheet } from "./states-sheet";
import { RefundDialog, type RefundTarget } from "@/components/materials/refund-dialog";

type Dialog = "approve" | "approvePayment" | "deliver" | "cancel" | "refund" | null;

type Done = {
  message: string;
  step: MaterialTodoStep | "refunds";
  next: { id: string; folio: string; club: string } | null;
  left: number;
};

export interface OrderViewProps {
  initialOrder: OrdenV2;
  initialReceipts: ComprobanteV2[];
  /** O10 failed on the server: the receipt block says so and keeps working. */
  receiptsFailed?: boolean;
  now: number;
}

export function OrderView({ initialOrder, initialReceipts, receiptsFailed = false, now }: OrderViewProps) {
  const t = useTranslations("materials.order");
  const format = useFormatter();
  const errors = useMaterialsErrorMessage();
  const [order, setOrder] = useState(initialOrder);
  const [receipts, setReceipts] = useState(initialReceipts);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busyLines, setBusyLines] = useState<ReadonlySet<string>>(new Set());
  const [markingFit, setMarkingFit] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [noAccountSeen, setNoAccountSeen] = useState(false);
  const doneRef = useRef<HTMLDivElement>(null);
  const rejectRef = useRef<HTMLTextAreaElement>(null);

  const operate = order.viewer?.can_operate === true;
  const fieldName = order.viewer?.operator_field_name ?? order.local_field.name ?? "";
  const folio = order.folio_referencia ?? order.id.slice(0, 8);
  const clubName = order.club?.name ?? order.director?.club ?? "";
  const sectionName = order.section?.club_type_name ?? "";
  const { current: pendingReceipt } = splitReceipts(receipts);
  const stepDays = daysSince(order.step_since, now);
  const late = isLate(order.stage, stepDays);
  const editable = operate && order.estado === "en_revision" && !done;
  const shortDate = (iso: string | null) => (iso ? format.dateTime(new Date(iso), SHORT_DATE) : "");
  // Date-only values (fecha_pago) arrive as UTC midnight: read them in UTC or they shift a day back.
  const dayDate = (iso: string | null) => (iso ? format.dateTime(new Date(iso), { ...SHORT_DATE, timeZone: "UTC" }) : "");
  const lineNames = order.lines.map((l) => ({
    product_id: l.product_id,
    variant_option_id: l.variant_option_id ?? null,
    name: lineName(l),
  }));

  // Mutations answer a reduced order: always read O3 (and O10) again.
  const reload = useCallback(async () => {
    const [nextOrder, nextReceipts] = await Promise.allSettled([getOrderV2(order.id), listReceiptsV2(order.id)]);
    if (nextOrder.status === "fulfilled") setOrder(nextOrder.value);
    if (nextReceipts.status === "fulfilled") setReceipts(nextReceipts.value);
  }, [order.id]);

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  async function finish(message: string, step: Done["step"]) {
    let next: Done["next"] = null;
    let left = 0;
    try {
      const page =
        step === "refunds"
          ? await listOrdersV2({ queue: "refunds", page: 1, pageSize: 3 })
          : await listOrdersV2({ queue: "todo", step, page: 1, pageSize: 3 });
      const others = page.data.filter((r) => r.id !== order.id);
      left = Math.max(0, page.total - (page.data.length - others.length));
      const first = others[0];
      if (first) next = { id: first.id, folio: first.folio_referencia ?? first.id.slice(0, 8), club: first.club.name };
    } catch {
      // Without the next order the banner still offers «Volver a Pedidos».
    }
    toast.success(message);
    setDone({ message, step, next, left });
    await reload();
  }

  // ─── Lines ─────────────────────────────────────────────────────────────────

  async function changeLine(change: LineChange) {
    setBusyLines((prev) => new Set(prev).add(change.lineId));
    try {
      await patchOrderLine(order.id, change.lineId, {
        disponibilidad: change.disponibilidad,
        ...(change.qty_disponible !== undefined ? { qty_disponible: change.qty_disponible } : {}),
      });
    } catch (error) {
      toast.error(errors.fromError(error, "lines", lineNames).message);
    } finally {
      await reload();
      setBusyLines((prev) => {
        const nextSet = new Set(prev);
        nextSet.delete(change.lineId);
        return nextSet;
      });
    }
  }

  async function markFit() {
    const fit = linesThatFit(order.lines);
    if (fit.length === 0) return;
    setMarkingFit(true);
    try {
      await patchOrderLines(
        order.id,
        fit.map((l) => ({ line_id: l.id, disponibilidad: "disponible" as const })),
      );
      toast.success(t("lines.markedToast", { count: fit.length }));
    } catch (error) {
      toast.error(errors.fromError(error, "lines", lineNames).message);
    } finally {
      await reload();
      setMarkingFit(false);
    }
  }

  // ─── Actions ───────────────────────────────────────────────────────────────

  async function confirmApprove() {
    try {
      await approveOrder(order.id);
    } catch (error) {
      if (materialsErrorCode(error) === "MATERIALS_COLLECTION_ACCOUNT_MISSING") {
        // D9: the account went away since the page loaded.
        setNoAccountSeen(true);
        setDialog(null);
        await reload();
        return;
      }
      const description = describeMaterialsError(error, "approve", lineNames);
      if (description.key === "insufficientStock" || description.key === "insufficientStockGeneric") {
        await reload();
      }
      throw new Error(errors.fromDescription(description));
    }
    await finish(t("approve.done", { folio }), "review");
  }

  async function confirmApprovePayment() {
    if (!pendingReceipt) return;
    try {
      await approveReceipt(order.id, pendingReceipt.id);
    } catch (error) {
      throw new Error(errors.fromError(error, "receiptApprove").message);
    }
    await finish(t("approvePayment.done", { folio }), "receipt");
  }

  async function confirmDeliver() {
    try {
      await deliverOrder(order.id);
    } catch (error) {
      throw new Error(errors.fromError(error, "deliver").message);
    }
    await finish(t("deliver.done", { folio }), "deliver");
  }

  async function confirmCancel(reason: string) {
    const refund = order.estado === "pagada";
    try {
      await cancelOrder(order.id, reason);
    } catch (error) {
      throw new Error(errors.fromError(error, "cancel").message);
    }
    toast.success(refund ? t("cancel.doneRefund", { folio }) : t("cancel.done", { folio }));
    await reload();
  }

  async function onRefundDone(target: RefundTarget) {
    await finish(t("refund.done", { amount: formatMaterialsMoney(target.amountCentavos) }), "refunds");
  }

  // ─── Rail pieces ───────────────────────────────────────────────────────────

  const next = orderNextStep(order);
  const nextText = (() => {
    switch (next.key) {
      case "resolveLines":
        return t("next.resolveLines", { count: next.count });
      case "soldOut":
        return operate ? t("next.soldOutOperate") : t("next.soldOutSupervise");
      case "short":
        return operate ? t("next.shortOperate") : t("next.shortSupervise");
      case "noAccount":
        return t("next.noAccount");
      case "readyToApprove":
        return operate ? t("next.readyOperate") : t("next.readySupervise");
      case "receiptToConfirm":
        return operate ? t("next.receiptOperate") : t("next.receiptSupervise");
      case "awaitingReceipt":
        return t("next.awaiting");
      case "readyToDeliver":
        return next.entrega === "envio" ? t("next.deliverEnvio") : t("next.deliverRecoger");
      case "refundDone":
        return t("next.refundDone", {
          date: shortDate(order.refund_done_at),
          name: order.actors?.refund_done?.name ?? "—",
        });
      case "refundPending":
        return t("next.refundPending");
      default:
        return t("next.closed");
    }
  })();

  const block = noAccountSeen && order.estado === "en_revision" ? ({ key: "noAccount" } as const) : approveBlock(order);
  const waitText = stepDays === 0 ? t("actions.waitToday") : t("actions.waitDays", { days: stepDays });
  const declared = pendingReceipt?.monto_centavos ?? null;

  const blockedReason = (() => {
    if (!block) return null;
    if (block.key === "noAccount") {
      return (
        <p className="text-sm text-muted-foreground" data-blocked="noAccount">
          {t("blocked.noAccount", { field: fieldName })}{" "}
          <Link
            href={materialsCollectionHref(order.local_field.local_field_id)}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {t("blocked.noAccountLink")}
          </Link>
        </p>
      );
    }
    if (block.key === "unresolved") {
      return <p className="text-sm text-muted-foreground" data-blocked="unresolved">{t("blocked.unresolved", { count: block.count })}</p>;
    }
    if (block.key === "short") {
      const short = shortLines(order.lines);
      const first = short[0];
      return (
        <p className="text-sm text-muted-foreground" data-blocked="short">
          {short.length === 1 && first
            ? t("blocked.shortOne", { name: lineName(first), asked: linePieces(first), stock: first.stock_today ?? 0 })
            : t("blocked.short", { count: short.length })}
        </p>
      );
    }
    return <p className="text-sm text-muted-foreground" data-blocked={block.key}>{t(`blocked.${block.key}`)}</p>;
  })();

  const operatorActions = (() => {
    switch (order.stage) {
      case "review":
        return block ? (
          // As the mockup: the button stays in place, disabled, with the reason under it.
          <div className="flex flex-col gap-2">
            <Button type="button" className="w-full" disabled aria-describedby="approve-blocked-reason">
              <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
              {t("actions.approve")}
            </Button>
            <div id="approve-blocked-reason" className="flex gap-2">
              <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              {blockedReason}
            </div>
          </div>
        ) : (
          <Button type="button" className="w-full" onClick={() => setDialog("approve")}>
            <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
            {t("actions.approve")}
          </Button>
        );
      case "receipt":
        return pendingReceipt ? (
          rejecting ? (
            <RejectForm
              inputRef={rejectRef}
              onCancel={() => setRejecting(false)}
              onConfirm={async (reason) => {
                try {
                  await rejectReceipt(order.id, pendingReceipt.id, reason);
                } catch (error) {
                  throw new Error(errors.fromError(error, "receiptReject").message);
                }
                setRejecting(false);
                await finish(t("reject.done", { folio }), "receipt");
              }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <Button type="button" className="w-full" onClick={() => setDialog("approvePayment")}>
                <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
                {t("actions.approvePayment")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setRejecting(true);
                  window.setTimeout(() => rejectRef.current?.focus(), 0);
                }}
              >
                <XCircle data-icon="inline-start" aria-hidden="true" />
                {t("actions.reject")}
              </Button>
            </div>
          )
        ) : null;
      case "waiting_club":
        return <QuietNote>{t("actions.waitingClub", { wait: waitText })}</QuietNote>;
      case "deliver":
        return (
          <Button type="button" className="w-full" onClick={() => setDialog("deliver")}>
            {order.entrega === "envio" ? (
              <Truck data-icon="inline-start" aria-hidden="true" />
            ) : (
              <Package data-icon="inline-start" aria-hidden="true" />
            )}
            {t("actions.deliver")}
          </Button>
        );
      default:
        return order.refund_pending ? (
          <div className="space-y-2">
            <Button type="button" className="w-full" onClick={() => setDialog("refund")}>
              {t("actions.refund")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("actions.refundHint")}</p>
          </div>
        ) : null;
    }
  })();

  const superviseLine = (() => {
    if (order.stage === "waiting_club") return t("supervise.waiting", { wait: waitText, field: fieldName });
    if (order.stage === "closed") return order.refund_pending ? t("supervise.refund", { field: fieldName }) : t("supervise.closed");
    return t("supervise.operates", { field: fieldName });
  })();

  const cancellable = operate && !done && (order.estado === "en_revision" || order.estado === "aprobada" || order.estado === "pagada");
  const stepLeft = (step: Done["step"]) => (step === "refunds" ? "" : t(`actions.stepLeft.${step}`));

  // ─── Pay card ──────────────────────────────────────────────────────────────

  const frozen = order.bank_account_clabe
    ? { bank: order.bank_name, holder: order.account_holder, clabe: order.bank_account_clabe }
    : null;
  const preview = order.estado === "en_revision" ? (order.collection_preview?.account ?? null) : null;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("pay.copied", { what }));
    } catch {
      toast.error(errors.fromDescription({ key: "generic" }));
    }
  }

  const payRows = (bank: string | null, holder: string | null, clabe: string) => (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
      <dt className="text-muted-foreground">{t("pay.bank")}</dt>
      <dd>{bank}</dd>
      <dt className="text-muted-foreground">{t("pay.holder")}</dt>
      <dd>{holder}</dd>
      <dt className="text-muted-foreground">{t("pay.clabe")}</dt>
      <dd className="flex items-center gap-1 font-mono tabular-nums">
        {formatClabe(clabe)}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t("pay.copy", { what: t("pay.copyClabe") })}
          onClick={() => copy(clabe, t("pay.copyClabe"))}
        >
          <Copy aria-hidden="true" />
        </Button>
      </dd>
    </dl>
  );

  const payCard = (() => {
    if (frozen) {
      return (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {order.approved_at ? t("pay.frozen", { date: shortDate(order.approved_at) }) : null}
          </p>
          {payRows(frozen.bank, frozen.holder, frozen.clabe)}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                copy(
                  [frozen.bank, frozen.holder, frozen.clabe, folio, formatMaterialsMoney(order.total_centavos)]
                    .filter(Boolean)
                    .join("\n"),
                  t("pay.copyAllWhat"),
                )
              }
            >
              <Copy data-icon="inline-start" aria-hidden="true" />
              {t("pay.copyAll")}
            </Button>
            <PaymentSheetPrintButton orden={order} />
          </div>
          <p className="text-xs text-muted-foreground">{t("pay.keeps")}</p>
        </div>
      );
    }
    if (preview) {
      return (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">{t("pay.preview", { source: preview.source })}</p>
          {payRows(preview.bank_name, preview.account_holder, preview.clabe)}
          <p className="text-xs text-muted-foreground">{t("pay.previewNote")}</p>
        </div>
      );
    }
    if (order.estado === "en_revision") return <p className="text-sm text-muted-foreground">{t("pay.noAccount")}</p>;
    if (order.estado === "cancelada" && !order.approved_at)
      return <p className="text-sm text-muted-foreground">{t("pay.cancelledBefore")}</p>;
    return <p className="text-sm text-muted-foreground">{t("pay.approvedWithout", { field: fieldName })}</p>;
  })();

  const pickup = order.pickup_address ?? order.collection_preview?.pickup_address ?? null;

  // ─── Render ────────────────────────────────────────────────────────────────

  const card = "rounded-xl bg-card p-4 shadow-card";

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: t("breadcrumb"), href: materialOrdersHref() }, { label: folio }]}
        title={folio}
        titleTrailing={
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusBadge estado={order.estado} />
            {order.refund_pending ? <RefundPendingChip /> : null}
            {order.refund_done_at ? <RefundDoneChip /> : null}
          </span>
        }
        description={
          <span className="flex items-start gap-1.5">
            <SectionLogo clubTypeName={sectionName} className="mt-0.5" />
            <span>
              {t("subtitle", {
                club: clubName,
                section: sectionName,
                field: order.local_field.name ?? "",
                director: order.director?.nombre ?? "—",
                date: shortDate(order.created_at),
              })}
            </span>
          </span>
        }
      />

      {order.estado === "cancelada" && order.cancel_reason ? (
        <section className={card} aria-labelledby="cancel-note-heading">
          <h2 id="cancel-note-heading" className="font-semibold text-sm tracking-tight">
            {t("cancelNote.title")}
          </h2>
          <p className="mt-1 text-sm">«{order.cancel_reason}»</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("cancelNote.by", { name: order.actors?.cancelled?.name ?? "—", date: shortDate(order.cancelled_at) })}
          </p>
        </section>
      ) : null}

      {/* Container query: beside the rail only when the lines table still fits. */}
      <div className="@container">
        <div className="grid gap-6 @[68rem]:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <OrderLines
              order={order}
              editable={editable}
              busyLineIds={busyLines}
              onChangeLine={changeLine}
              onMarkFit={markFit}
              markingFit={markingFit}
            />
            {receiptsFailed && receipts.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("errors.generic")}</p>
            ) : (
              <OrderReceipt receipts={receipts} folio={folio} />
            )}
            {order.notas ? (
              <section className={card} aria-labelledby="order-notes-heading">
                <h2 id="order-notes-heading" className="font-semibold text-sm tracking-tight">
                  {t("notes.title")}
                </h2>
                <p className="mt-1 text-sm whitespace-pre-line">{order.notas}</p>
              </section>
            ) : null}
          </div>

          <aside className="space-y-4" aria-label={t("rail.label")}>
            <section className={`${card} space-y-3`} data-slot="order-state-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground uppercase">{t("rail.state")}</span>
                <StatesSheet order={order} receipts={receipts} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge estado={order.estado} />
                {late ? <LateChip days={stepDays} /> : null}
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                {order.stage === "closed"
                  ? t("rail.closedOn", { date: format.dateTime(new Date(order.step_since), LONG_DATE) })
                  : t("rail.since", { date: shortDate(order.step_since), days: stepDays })}
              </p>
              <p className="text-sm font-medium" data-slot="order-next">
                {nextText}
              </p>

              {order.stage === "receipt" && pendingReceipt && declared !== null ? (
                <dl aria-label={t("compare.label")} className="space-y-1 border-t pt-3 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{t("compare.total")}</dt>
                    <dd className="tabular-nums">
                      <MoneyFormat centavos={order.total_centavos} />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{t("compare.declared")}</dt>
                    <dd className="tabular-nums">
                      <MoneyFormat centavos={declared} />
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">{t("compare.diff")}</dt>
                    <dd className="flex items-center gap-2 tabular-nums">
                      {declared !== order.total_centavos ? <MoneyFormat centavos={declared - order.total_centavos} /> : null}
                      <MatchChip matches={declared === order.total_centavos} />
                    </dd>
                  </div>
                  <p className="pt-1 text-xs text-muted-foreground">
                    {t("compare.note", {
                      ref: pendingReceipt.ref_bancaria_declarada ?? "—",
                      date: dayDate(pendingReceipt.fecha_pago),
                      who: operate ? "operate" : "supervise",
                    })}
                  </p>
                </dl>
              ) : null}

              {done ? (
                <div
                  ref={doneRef}
                  tabIndex={-1}
                  role="status"
                  data-slot="order-done"
                  className="space-y-2 rounded-lg bg-muted px-3 py-3 text-sm outline-none"
                >
                  <p className="flex items-start gap-2 font-medium">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                    {done.message}
                  </p>
                  {done.next ? (
                    <>
                      <Button asChild size="sm" className="w-full">
                        <Link href={materialOrderHref(done.next.id)}>
                          {t("actions.next", { folio: done.next.folio, club: done.next.club })}
                          <ArrowRight data-icon="inline-end" aria-hidden="true" />
                        </Link>
                      </Button>
                      {done.step !== "refunds" ? (
                        <p className="text-xs text-muted-foreground">
                          {t("actions.nextHint", { step: t(`actions.stepLabel.${done.step}`) })}
                        </p>
                      ) : null}
                    </>
                  ) : done.step !== "refunds" ? (
                    <p className="text-xs text-muted-foreground">{t("actions.noneLeft", { left: stepLeft(done.step) })}</p>
                  ) : null}
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link href={done.step === "refunds" ? materialOrdersHref({ tab: "refunds" }) : materialOrdersHref()}>
                      {done.step === "refunds" ? t("actions.backRefunds") : t("actions.back")}
                    </Link>
                  </Button>
                </div>
              ) : operate ? (
                // A closed order has no operator action: no empty divider under the state.
                operatorActions ? (
                  <div className="space-y-2 border-t pt-3" data-slot="order-actions">
                    {operatorActions}
                  </div>
                ) : null
              ) : (
                <p className="flex items-start gap-2 border-t pt-3 text-sm text-muted-foreground" data-slot="order-supervise">
                  <Eye className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {superviseLine}
                </p>
              )}
            </section>

            <section className={`${card} space-y-1`} data-slot="order-totals">
              <p className="text-xs font-medium text-muted-foreground uppercase">{t("totals.total")}</p>
              <p className="font-semibold text-2xl tracking-tight tabular-nums">
                <MoneyFormat centavos={order.total_centavos} />
              </p>
              <p className="text-xs text-muted-foreground">
                {t("totals.pieces", { count: order.lines.reduce((s, l) => s + (l.disponibilidad === "parcial" ? (l.qty_disponible ?? 0) : l.disponibilidad === "agotado" ? 0 : l.qty), 0) })}
                {order.entrega === "envio" ? ` · ${t("totals.shipping", { amount: formatMaterialsMoney(order.envio_centavos) })}` : ""}
              </p>
              {order.refund_pending ? (
                <p className="text-xs text-warning-foreground dark:text-warning">
                  {t("totals.refundPending", {
                    amount: formatMaterialsMoney(order.total_centavos),
                    days: daysSince(order.cancelled_at, now),
                  })}
                </p>
              ) : null}
              {order.refund_done_at ? (
                <p className="text-xs text-muted-foreground">
                  {t("totals.refundDone", { amount: formatMaterialsMoney(order.total_centavos) })}
                </p>
              ) : null}
            </section>

            <section className={`${card} space-y-3`} aria-labelledby="order-pay-heading">
              <h2 id="order-pay-heading" className="font-semibold text-sm tracking-tight">
                {t("pay.title")}
              </h2>
              {payCard}
            </section>

            <section className={`${card} space-y-2`} aria-labelledby="order-delivery-heading">
              <h2 id="order-delivery-heading" className="font-semibold text-sm tracking-tight">
                {t("delivery.title")}
              </h2>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-muted-foreground">{t("delivery.mode")}</dt>
                <dd>{order.entrega === "envio" ? t("delivery.envio") : t("delivery.recoger")}</dd>
                {order.entrega === "recoger" ? (
                  <>
                    <dt className="text-muted-foreground">{t("delivery.where")}</dt>
                    <dd className={pickup ? undefined : "text-muted-foreground"}>{pickup ?? t("delivery.noAddress")}</dd>
                  </>
                ) : null}
              </dl>
            </section>

            {cancellable ? (
              <Button type="button" variant="ghost" className="w-full text-destructive" onClick={() => setDialog("cancel")}>
                {t("actions.cancel")}
              </Button>
            ) : null}
          </aside>
        </div>
      </div>

      {operate ? (
        <>
          <ConfirmDialog
            open={dialog === "approve"}
            onOpenChange={(open) => setDialog(open ? "approve" : null)}
            title={t("approve.title", { folio })}
            description={
              <div className="space-y-2">
                <p>
                  {t("approve.description", {
                    source: order.collection_preview?.account?.source ?? "field",
                    bank: order.collection_preview?.account?.bank_name ?? "",
                    clabe: formatClabe(order.collection_preview?.account?.clabe),
                    club: clubName,
                    total: formatMaterialsMoney(order.total_centavos),
                  })}
                </p>
                {order.entrega === "envio" ? (
                  <p>{t("approve.shipping", { amount: formatMaterialsMoney(order.envio_centavos) })}</p>
                ) : null}
              </div>
            }
            confirmLabel={t("approve.confirm")}
            cancelLabel={t("approve.back")}
            onConfirm={confirmApprove}
          />
          <ConfirmDialog
            open={dialog === "approvePayment"}
            onOpenChange={(open) => setDialog(open ? "approvePayment" : null)}
            title={t("approvePayment.title", { folio })}
            description={
              <div className="space-y-2">
                <p>{t("approvePayment.description", { field: fieldName })}</p>
                {declared !== null && declared !== order.total_centavos ? (
                  <p>
                    {t("approvePayment.mismatch", {
                      declared: formatMaterialsMoney(declared),
                      total: formatMaterialsMoney(order.total_centavos),
                    })}
                  </p>
                ) : null}
              </div>
            }
            confirmLabel={t("approvePayment.confirm")}
            cancelLabel={t("approvePayment.back")}
            onConfirm={confirmApprovePayment}
          />
          <ConfirmDialog
            open={dialog === "deliver"}
            onOpenChange={(open) => setDialog(open ? "deliver" : null)}
            title={t("deliver.title", { folio })}
            description={order.entrega === "envio" ? t("deliver.envio") : t("deliver.recoger", { club: clubName })}
            confirmLabel={t("deliver.confirm")}
            cancelLabel={t("deliver.back")}
            onConfirm={confirmDeliver}
          />
          <CancelOrderDialog
            order={order}
            open={dialog === "cancel"}
            onOpenChange={(open) => setDialog(open ? "cancel" : null)}
            onConfirm={confirmCancel}
          />
          <RefundDialog
            target={
              dialog === "refund"
                ? {
                    orderId: order.id,
                    folio,
                    amountCentavos: order.total_centavos,
                    clubName,
                    sectionName,
                  }
                : null
            }
            onOpenChange={(open) => {
              if (!open) setDialog(null);
            }}
            onDone={onRefundDone}
          />
        </>
      ) : null}
    </div>
  );
}

function RejectForm({
  inputRef,
  onCancel,
  onConfirm,
}: {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const t = useTranslations("materials.order.reject");
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = reason.trim();
  const tooShort = trimmed.length < REJECT_REASON_MIN;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (tooShort || working) return;
    setWorking(true);
    setError(null);
    try {
      await onConfirm(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setWorking(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-2"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !working) {
          e.preventDefault();
          onCancel();
        }
      }}
    >
      <Label htmlFor="reject-reason">{t("label")}</Label>
      <Textarea
        ref={inputRef}
        id="reject-reason"
        value={reason}
        rows={3}
        maxLength={REASON_MAX}
        placeholder={t("placeholder")}
        disabled={working}
        aria-invalid={(touched && tooShort) || undefined}
        aria-describedby="reject-reason-hint"
        onChange={(e) => setReason(e.target.value)}
      />
      <div id="reject-reason-hint" className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span className={touched && tooShort ? "text-destructive" : undefined}>
          {touched && tooShort ? t("tooShort") : t("hint")}
        </span>
        <span className="tabular-nums">{t("counter", { count: reason.length, max: REASON_MAX })}</span>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" className="flex-1" disabled={working} onClick={onCancel}>
          {t("back")}
        </Button>
        <Button type="submit" variant="destructive" size="sm" className="flex-1" loading={working}>
          {t("confirm")}
        </Button>
      </div>
    </form>
  );
}
