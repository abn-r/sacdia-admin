"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileText, Plus, RefreshCw, Send } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { apiErrorCode } from "@/lib/api/error-code";
import { triggerMonthlyReportPdfDownload } from "@/lib/api/monthly-reports";
import {
  generateAnnualReport,
  generateQuarterlyReport,
  regenerateAnnualReport,
  regenerateQuarterlyReport,
  triggerAnnualReportPdfDownload,
  triggerQuarterlyReportPdfDownload,
} from "@/lib/api/reports";
import {
  deliverLateMonthly,
  generateMissingPeriodic,
  type MonthlyDeliveryRow,
  type PeriodicKind,
  type ReportKind,
} from "@/lib/api/reports-delivery";

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status !== 0 && error.status < 500 && error.message) return error.message;
  return fallback;
}

/** «Generar y entregar ahora» for a late month, behind a confirmation. */
export function DeliverLateButton({
  sectionId,
  year,
  month,
  monthName,
  what,
  onDone,
}: {
  sectionId: number;
  year: number;
  month: number;
  /** «noviembre» for the question. */
  monthName: string;
  /** «noviembre de Orión · Conquistadores» for the toast. */
  what: string;
  onDone: (row: MonthlyDeliveryRow) => void;
}) {
  const t = useTranslations("reportsBoard.dialogs.deliver");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const confirm = async () => {
    setError(undefined);
    try {
      const row = await deliverLateMonthly(sectionId, year, month);
      toast.success(t("done", { what }));
      onDone(row);
    } catch (caught) {
      const code = caught instanceof ApiError ? apiErrorCode(caught) : undefined;
      const message =
        code === "MONTHLY_REPORT_ALREADY_DELIVERED"
          ? t("errors.delivered")
          : code === "MONTHLY_REPORT_YEAR_CLOSED"
            ? t("errors.yearClosed")
            : code === "MONTHLY_REPORT_PERIOD_OPEN"
              ? t("errors.periodOpen")
              : messageOf(caught, t("errors.generic"));
      setError(message);
      throw caught;
    }
  };

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <Send aria-hidden />
        {t("action")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setError(undefined);
        }}
        title={t("title", { month: monthName })}
        description={t("text")}
        confirmLabel={t("confirm")}
        onConfirm={confirm}
        error={error}
      />
    </>
  );
}

/** «Generar ahora» for one section whose quarterly or annual report does not exist yet. */
export function GenerateOneButton({
  sectionId,
  kind,
  yearId,
  quarter,
  what,
  onDone,
  variant = "default",
}: {
  sectionId: number;
  kind: PeriodicKind;
  yearId: number;
  quarter: number | null;
  what: string;
  onDone: () => void;
  variant?: "default" | "outline";
}) {
  const t = useTranslations("reportsBoard.dialogs.generateOne");
  const [pending, setPending] = useState(false);

  const run = async () => {
    setPending(true);
    try {
      if (kind === "quarterly") {
        await generateQuarterlyReport({ clubSectionId: sectionId, ecclesiasticalYearId: yearId, quarter: quarter ?? 1 });
      } else {
        await generateAnnualReport({ clubSectionId: sectionId, ecclesiasticalYearId: yearId });
      }
      toast.success(t("done", { what }));
      onDone();
    } catch (caught) {
      toast.error(messageOf(caught, t("generic")));
    } finally {
      setPending(false);
    }
  };

  return (
    <Button type="button" size="sm" variant={variant} loading={pending} onClick={run}>
      <Plus aria-hidden />
      {t("action")}
    </Button>
  );
}

/** «Recalcular…» a closed quarterly or annual report (super-admin and admin). */
export function RecalculateDialog({
  open,
  onOpenChange,
  reportId,
  kind,
  what,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reportId: string;
  kind: PeriodicKind;
  what: string;
  onDone: () => void;
}) {
  const t = useTranslations("reportsBoard.dialogs.recalculate");
  const [error, setError] = useState<string | undefined>();
  const confirm = async () => {
    setError(undefined);
    try {
      const id = Number(reportId);
      if (kind === "quarterly") await regenerateQuarterlyReport(id);
      else await regenerateAnnualReport(id);
      toast.success(t("done", { what }));
      onDone();
    } catch (caught) {
      setError(messageOf(caught, t("generic")));
      throw caught;
    }
  };
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setError(undefined);
      }}
      title={t("title", { what })}
      description={t("text")}
      confirmLabel={t("confirm")}
      onConfirm={confirm}
      error={error}
    />
  );
}

export function RecalculateButton(props: Omit<Parameters<typeof RecalculateDialog>[0], "open" | "onOpenChange">) {
  const t = useTranslations("reportsBoard.dialogs.recalculate");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        <RefreshCw aria-hidden />
        {t("action")}
      </Button>
      <RecalculateDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** «Generar los N que faltan…» for the territory on screen. */
export function GenerateMissingButton({
  count,
  kind,
  yearId,
  quarter,
  scope,
  scopeName,
  periodLabel,
  closesAt,
  onDone,
}: {
  count: number;
  kind: PeriodicKind;
  yearId: number;
  quarter: number | null;
  scope?: string;
  scopeName: string;
  periodLabel: string;
  closesAt: string;
  onDone: () => void;
}) {
  const t = useTranslations("reportsBoard.dialogs.generate");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const confirm = async () => {
    setError(undefined);
    try {
      const result = await generateMissingPeriodic({
        kind,
        ecclesiastical_year_id: yearId,
        ...(kind === "quarterly" && quarter ? { quarter } : {}),
        ...(scope ? { scope } : {}),
      });
      const done = t("done", { created: result.created });
      if (result.failed > 0) toast.warning(`${done} ${t("partial", { failed: result.failed })}`);
      else toast.success(done);
      onDone();
    } catch (caught) {
      setError(messageOf(caught, t("generic")));
      throw caught;
    }
  };

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        {t("action", { count })}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setError(undefined);
        }}
        title={t("title", { count, period: periodLabel })}
        description={t("text", { name: scopeName, date: closesAt })}
        confirmLabel={t("confirm")}
        onConfirm={confirm}
        error={error}
      />
    </>
  );
}

/** PDF of a report that exists. */
export function ReportPdfButton({
  kind,
  reportId,
  what,
  iconOnly = false,
}: {
  kind: ReportKind;
  reportId: string;
  what: string;
  iconOnly?: boolean;
}) {
  const t = useTranslations("reportsBoard");
  const [pending, setPending] = useState(false);
  const download = async () => {
    setPending(true);
    try {
      if (kind === "monthly") await triggerMonthlyReportPdfDownload(reportId);
      else if (kind === "quarterly") await triggerQuarterlyReportPdfDownload(Number(reportId));
      else await triggerAnnualReportPdfDownload(Number(reportId));
    } catch {
      toast.error(t("dialogs.pdfError"));
    } finally {
      setPending(false);
    }
  };
  if (iconOnly) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        loading={pending}
        onClick={download}
        aria-label={t("table.pdfOf", { what })}
      >
        <FileText aria-hidden />
      </Button>
    );
  }
  return (
    <Button type="button" variant="outline" size="sm" loading={pending} onClick={download}>
      <FileText aria-hidden />
      {t("table.pdf")}
    </Button>
  );
}
