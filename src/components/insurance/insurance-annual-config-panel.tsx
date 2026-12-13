"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { CheckCircle2, Lock, Settings2 } from "lucide-react";

import { ClubTypeMark } from "@/components/insurance/club-type-mark";
import { InsurancePriceDialog } from "@/components/insurance/insurance-price-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getInsuranceAnnualConfig,
  type InsuranceAnnualConfig,
} from "@/lib/api/insurance-coverage";
import { daysUntil, formatMxn, isoDay, unitCostNumber } from "@/lib/insurance/config";

type PanelProps = {
  /** Super-admin picking a field; anchored actors leave it out. */
  localFieldId?: number | null;
  /** Link to Órdenes de pago where the payment instructions are edited. */
  canConfigurePaymentInstructions: boolean;
};

type LoadState =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "ready"; config: InsuranceAnnualConfig };

export const PAYMENT_ORDERS_HREF = "/dashboard/payment-orders";

/** Price per club type and the one deadline of a field, for whoever configures it. */
export function InsuranceAnnualConfigPanel({
  localFieldId = null,
  canConfigurePaymentInstructions,
}: PanelProps) {
  const t = useTranslations("insurance_config");
  const format = useFormatter();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [dialogOpen, setDialogOpen] = useState(false);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getInsuranceAnnualConfig(localFieldId).then(
      (config) => {
        if (!cancelled) setState({ status: "ready", config });
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: "error", error });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [localFieldId, attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  };

  if (state.status === "loading") return <PanelSkeleton label={t("loading")} />;

  if (state.status === "error") {
    const mapped = errorStateFromError(state.error);
    return (
      <ErrorState
        kind={mapped.kind}
        {...(mapped.detail ? { detail: mapped.detail } : {})}
        title={t("error.title")}
        onRetry={retry}
      />
    );
  }

  const { config } = state;
  const year = config.year;
  if (!year) {
    return (
      <InlineNotice>
        <p className="font-medium">{t("noYear.title")}</p>
        <p className="text-muted-foreground">{t("noYear.text")}</p>
      </InlineNotice>
    );
  }

  const money = formatMxn;
  const day = (value: string) =>
    format.dateTime(isoDay(value), { dateStyle: "long", timeZone: "UTC" });
  const left = (value: string) => {
    const days = daysUntil(value);
    return days >= 0 ? t("deadline.left", { count: days }) : t("deadline.passed");
  };

  const missing = config.club_types.filter(
    (type) => type.clubs_count > 0 && type.unit_cost === null,
  );
  const nothingSet =
    config.club_types.every((type) => type.unit_cost === null) &&
    config.purchase_deadline === null;
  const openForm = () => setDialogOpen(true);

  return (
    <div className="space-y-6">
      {nothingSet ? (
        <EmptyState
          icon={Settings2}
          title={t("empty.title", { year: year.label })}
          description={t("empty.text")}
        >
          <Button onClick={openForm}>{t("mine.setPrice")}</Button>
        </EmptyState>
      ) : (
        <section aria-labelledby="insurance-price-h" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="insurance-price-h"
              className="font-semibold text-base tracking-tight"
            >
              {t("mine.priceTitle")}
            </h2>
            <Button
              variant={missing.length === config.club_types.length ? "default" : "outline"}
              onClick={openForm}
            >
              {missing.length === config.club_types.length
                ? t("mine.setPrice")
                : t("mine.edit")}
            </Button>
          </div>

          {missing.length > 0 ? (
            <InlineNotice>
              <p>
                {t("mine.missingNotice", {
                  types: format.list(
                    missing.map((type) => type.club_type_name),
                    { type: "conjunction" },
                  ),
                })}
              </p>
            </InlineNotice>
          ) : null}

          <ul className="divide-y rounded-xl bg-card shadow-card">
            {config.club_types.map((type) => {
              const cost = unitCostNumber(type.unit_cost);
              return (
                <li
                  key={type.club_type_id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <ClubTypeMark name={type.club_type_name} size={24} bold />
                    <p className="text-muted-foreground text-xs">
                      {type.clubs_count > 0
                        ? t("clubsCount", { count: type.clubs_count })
                        : t("mine.noClubs")}
                    </p>
                  </div>
                  {cost !== null ? (
                    <span className="font-semibold tabular-nums">{money(cost)}</span>
                  ) : type.clubs_count > 0 ? (
                    <StatusBadge intent="warning" label={t("noPrice")} />
                  ) : (
                    <span className="text-muted-foreground text-sm">
                      {t("noPrice")}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          <dl className="divide-y rounded-xl bg-card text-sm shadow-card">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-muted-foreground">{t("mine.deadlineLabel")}</dt>
              <dd className="text-right font-medium tabular-nums">
                {config.purchase_deadline ? (
                  <>
                    {day(config.purchase_deadline)}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {left(config.purchase_deadline)}
                    </span>
                  </>
                ) : (
                  <span className="font-normal text-muted-foreground">
                    {t("mine.noDeadline")}
                  </span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-muted-foreground">{t("mine.validUntil")}</dt>
              <dd className="text-right font-medium tabular-nums">
                {day(year.end_date)}{" "}
                <span className="font-normal text-muted-foreground">
                  · {t("mine.endOfYear")}
                </span>
              </dd>
            </div>
          </dl>

          <div className="space-y-1.5 text-muted-foreground text-xs">
            {config.deadline_locked ? (
              <p className="flex items-start gap-1.5">
                <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                <span>{t("mine.deadlineLocked", { year: year.label })}</span>
              </p>
            ) : null}
            <p>{t("mine.afterDeadline")}</p>
          </div>
        </section>
      )}

      <section aria-labelledby="insurance-instr-h" className="space-y-2">
        <h2
          id="insurance-instr-h"
          className="font-semibold text-base tracking-tight"
        >
          {t("instructions.title")}
        </h2>
        {config.has_payment_instructions ? (
          <p className="flex items-center gap-2 text-sm">
            <CheckCircle2 aria-hidden className="size-4 text-success" />
            <span>{t("instructions.has")}</span>
          </p>
        ) : (
          <InlineNotice>
            <p className="font-medium">{t("instructions.missing")}</p>
            <p className="text-muted-foreground">{t("instructions.missingText")}</p>
          </InlineNotice>
        )}
        <p className="text-muted-foreground text-xs">
          {t("instructions.where")}{" "}
          {canConfigurePaymentInstructions ? (
            <Link
              href={PAYMENT_ORDERS_HREF}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              {config.has_payment_instructions
                ? t("instructions.linkEdit")
                : t("instructions.linkAdd")}
            </Link>
          ) : null}
        </p>
      </section>

      <p className="text-muted-foreground text-xs">
        {t("yearNote", { year: year.label, end: day(year.end_date) })}
      </p>

      {dialogOpen ? (
        <InsurancePriceDialog
          open
          onOpenChange={setDialogOpen}
          config={config}
          localFieldId={localFieldId}
          onSaved={(saved) => setState({ status: "ready", config: saved })}
        />
      ) : null}
    </div>
  );
}

function PanelSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {label}
      </span>
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="space-y-px overflow-hidden rounded-xl">
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-14 w-full rounded-none" />
        ))}
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
    </div>
  );
}
