"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Calendar, Info, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
import { FinanceEvidenceViewerDialog } from "@/components/finances/finance-evidence-viewer-dialog";
import { FinanceHistoryList } from "@/components/finances/finance-history-list";
import {
  FINANCE_EVIDENCE_ACCEPT,
  isFinanceIncome,
  uploadFinanceEvidence,
  type Finance,
} from "@/lib/api/finances";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { resolveMovementAccess } from "@/lib/finances/access";
import { useFinanceDates } from "@/lib/finances/dates";
import { notifyFinancesChanged } from "@/lib/finances/events";
import { useFinanceMoney } from "@/lib/finances/money";
import { cn } from "@/lib/utils";

const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;

export interface MovementSheetProps {
  /** The movement to show; null keeps the sheet closed. */
  finance: Finance | null;
  clubName: string;
  sectionName: string;
  /** `viewer.can_write_closed_period` of the backend. */
  canWriteClosed: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
  onEdit: (finance: Finance) => void;
  onDelete: (finance: Finance) => void;
  /** Where focus goes when the sheet closes (the row that opened it). */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * Detail of one movement in a side sheet: data, who captured and modified it,
 * the closing note, «Cambios tras el cierre», evidence photos and the actions
 * the viewer may take. A closed month for someone who cannot write there says
 * so in words next to the disabled buttons; photos can still be added.
 */
export function MovementSheet({
  finance,
  clubName,
  sectionName,
  canWriteClosed,
  canUpdate,
  canDelete,
  onClose,
  onEdit,
  onDelete,
  onCloseAutoFocus,
}: MovementSheetProps) {
  const t = useTranslations("finances.sheet");
  const ts = useTranslations("finances.state");
  const tf = useTranslations("finances.libro");
  const dates = useFinanceDates();
  const money = useFinanceMoney();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  const open = finance !== null;
  const closed = finance?.period_closed === true;
  const income = finance ? isFinanceIncome(finance) : false;
  const evidences = finance?.evidences ?? [];
  const evidenceCount = finance?.evidence_count ?? evidences.length;
  const changeCount = finance?.post_closing_change_count ?? 0;

  const access = resolveMovementAccess({
    canCreate: false,
    canUpdate,
    canDelete,
    canWriteClosed,
    closed,
    evidenceCount,
  });
  const readOnlyReason = ts("closedReadOnly");
  const showEdit = access.edit.denial !== "no_capability";
  const showDelete = access.delete.denial !== "no_capability";
  const closedBlocked =
    access.edit.denial === "closed_read_only" || access.delete.denial === "closed_read_only";
  const needsNote = access.edit.needsNote || access.delete.needsNote;

  async function addPhoto(file: File | undefined) {
    if (!file || !finance) return;
    if (!file.type.startsWith("image/") || file.size > MAX_EVIDENCE_BYTES) {
      toast.error(t("evidenceInvalid"));
      return;
    }
    setUploading(true);
    try {
      await uploadFinanceEvidence(finance.finance_id, file);
      toast.success(t("evidenceAdded"));
      notifyFinancesChanged();
    } catch {
      toast.error(t("evidenceFailed"));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const signed = finance
    ? money.signed(income ? Math.abs(finance.amount) : -Math.abs(finance.amount))
    : "";
  const sectionLogo = sectionName ? resolveClubTypeLogoSrc({ name: sectionName }) : null;

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
        <SheetContent
          showCloseButton
          onCloseAutoFocus={onCloseAutoFocus}
          className="flex h-full data-[side=right]:w-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:sm:max-w-[520px]"
        >
          {finance ? (
            <>
              <SheetHeader className="gap-1 border-b px-6 py-5 pr-14">
                <p className="text-xs text-muted-foreground">{t("context", { club: clubName })}</p>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <SheetTitle className="text-lg font-semibold tracking-tight [overflow-wrap:anywhere]">
                      {finance.description?.trim() || finance.finances_categories?.name || `#${finance.finance_id}`}
                    </SheetTitle>
                    <SheetDescription>
                      {finance.finances_categories?.name ?? "—"} ·{" "}
                      {income ? t("typeIncome") : t("typeExpense")}
                    </SheetDescription>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-2xl font-semibold tracking-tight tabular-nums",
                      income && "text-success",
                    )}
                  >
                    {signed}
                  </span>
                </div>
              </SheetHeader>

              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                <section aria-labelledby="mv-data" className="space-y-2">
                  <h3 id="mv-data" className="text-sm font-semibold">{t("data")}</h3>
                  <dl className="divide-y overflow-hidden rounded-xl bg-card text-sm shadow-card">
                    <Row label={t("date")}>
                      <span className="tabular-nums">{dates.day(finance.finance_date)}</span>
                    </Row>
                    <Row label={t("period")}>
                      <span className="flex flex-wrap items-center justify-end gap-2">
                        {dates.monthYear(finance.year, finance.month)}
                        {closed ? (
                          <StatusBadge
                            intent="neutral"
                            icon={Lock}
                            size="xs"
                            label={
                              finance.period_closed_at
                                ? ts("closedOn", { date: dates.day(finance.period_closed_at) })
                                : ts("closed")
                            }
                          />
                        ) : (
                          <StatusBadge intent="info" icon={Calendar} size="xs" label={ts("open")} />
                        )}
                      </span>
                    </Row>
                    <Row label={t("section")}>
                      <span className="inline-flex items-center gap-2">
                        {sectionLogo ? (
                          <Image
                            src={sectionLogo}
                            alt=""
                            width={16}
                            height={16}
                            className="object-contain"
                            style={{ height: 16, width: "auto" }}
                          />
                        ) : null}
                        {sectionName}
                      </span>
                    </Row>
                    <Row label={t("category")}>{finance.finances_categories?.name ?? "—"}</Row>
                  </dl>
                </section>

                <section aria-labelledby="mv-record" className="space-y-2">
                  <h3 id="mv-record" className="text-sm font-semibold">{t("record")}</h3>
                  <dl className="divide-y overflow-hidden rounded-xl bg-card text-sm shadow-card">
                    <Row label={tf("capturedBy")}>
                      <span>
                        {finance.created_by_name ?? "—"}
                        {finance.created_at ? (
                          <span className="text-muted-foreground tabular-nums">
                            {" "}· {dates.timestamp(finance.created_at)}
                          </span>
                        ) : null}
                      </span>
                    </Row>
                    <Row label={tf("modifiedBy")}>
                      {finance.modified_by_name ? (
                        <span>
                          {finance.modified_by_name}
                          {finance.modified_at ? (
                            <span className="text-muted-foreground tabular-nums">
                              {" "}· {dates.timestamp(finance.modified_at)}
                            </span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">{t("neverModified")}</span>
                      )}
                    </Row>
                  </dl>
                </section>

                {changeCount > 0 || closed ? (
                  <section aria-labelledby="mv-history" className="space-y-2">
                    <h3 id="mv-history" className="flex items-baseline justify-between text-sm font-semibold">
                      <span>{t("history")}</span>
                      {changeCount > 0 ? (
                        <span className="font-normal text-muted-foreground tabular-nums">{changeCount}</span>
                      ) : null}
                    </h3>
                    {changeCount > 0 ? (
                      <FinanceHistoryList key={finance.finance_id} financeId={finance.finance_id} />
                    ) : (
                      <p className="text-sm text-muted-foreground">{t("noHistory")}</p>
                    )}
                  </section>
                ) : null}

                <section aria-labelledby="mv-evidence" className="space-y-2">
                  <h3 id="mv-evidence" className="flex items-baseline justify-between text-sm font-semibold">
                    <span>{tf("evidence")}</span>
                    <span className="font-normal text-muted-foreground tabular-nums">
                      {t("evidenceOf", { count: evidenceCount, max: 3 })}
                    </span>
                  </h3>
                  {evidences.length > 0 || access.addEvidence.allowed ? (
                    <div className="grid grid-cols-3 gap-2">
                      {evidences.map((evidence, index) => (
                        <button
                          key={evidence.evidence_id}
                          type="button"
                          onClick={() => setViewerOpen(true)}
                          aria-label={t("viewPhoto", { n: index + 1, total: evidences.length })}
                          className="aspect-[4/3] overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- presigned evidence URLs */}
                          <img src={evidence.url} alt="" className="size-full object-cover" />
                        </button>
                      ))}
                      {access.addEvidence.allowed ? (
                        <>
                          <button
                            type="button"
                            disabled={uploading}
                            onClick={() => fileInput.current?.click()}
                            className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
                          >
                            <Plus className="size-5" aria-hidden />
                            {uploading ? t("uploading") : tf("addPhoto")}
                          </button>
                          <input
                            ref={fileInput}
                            type="file"
                            accept={FINANCE_EVIDENCE_ACCEPT}
                            className="sr-only"
                            tabIndex={-1}
                            aria-label={tf("addPhoto")}
                            data-testid="movement-evidence-input"
                            onChange={(event) => void addPhoto(event.target.files?.[0])}
                          />
                        </>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("noPhotos")}</p>
                  )}
                  <p className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      {closed ? `${t("photosClosed")} ` : ""}
                      {t("photosKept")}
                    </span>
                  </p>
                  {access.addEvidence.denial === "evidence_limit" ? (
                    <p className="text-xs text-muted-foreground">{t("evidenceLimit")}</p>
                  ) : null}
                </section>
              </div>

              <SheetFooter className="gap-2 border-t px-6 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  {showEdit ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!access.edit.allowed}
                      aria-describedby={closedBlocked ? "mv-closed-why" : undefined}
                      onClick={() => onEdit(finance)}
                    >
                      <Pencil aria-hidden />
                      {t("edit")}
                    </Button>
                  ) : null}
                  {showDelete ? (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={!access.delete.allowed}
                      aria-describedby={closedBlocked ? "mv-closed-why" : undefined}
                      onClick={() => onDelete(finance)}
                    >
                      <Trash2 aria-hidden />
                      {access.delete.allowed ? t("deleteAsk") : t("delete")}
                    </Button>
                  ) : null}
                  <Button type="button" variant="ghost" className="ml-auto" onClick={onClose}>
                    {t("close")}
                  </Button>
                </div>
                {closedBlocked ? (
                  <p id="mv-closed-why" className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>{readOnlyReason}</span>
                  </p>
                ) : null}
                {needsNote ? (
                  <p className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>{t("closedNeedsNote")}</span>
                  </p>
                ) : null}
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <FinanceEvidenceViewerDialog
        finance={viewerOpen ? finance : null}
        onOpenChange={(next) => {
          if (!next) setViewerOpen(false);
        }}
      />
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
