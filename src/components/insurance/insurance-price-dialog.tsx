"use client";

import { useId, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertCircle, Lock } from "lucide-react";

import { ClubTypeMark } from "@/components/insurance/club-type-mark";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/client";
import {
  INSURANCE_DEADLINE_LOCKED_CODE,
  INSURANCE_NO_YEAR_CODE,
  saveInsuranceAnnualConfig,
  type InsuranceAnnualConfig,
} from "@/lib/api/insurance-coverage";
import {
  formatMxn,
  isoDay,
  parsePriceInput,
  priceFieldValue,
  unitCostNumber,
} from "@/lib/insurance/config";

type PriceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: InsuranceAnnualConfig;
  /** Super-admin picking a field; anchored actors leave it out. */
  localFieldId?: number | null;
  onSaved: (config: InsuranceAnnualConfig) => void;
};

export function InsurancePriceDialog({
  open,
  onOpenChange,
  ...rest
}: PriceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Mounted only while open, so every opening starts from the saved values. */}
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <PriceForm {...rest} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function errorCode(error: unknown): string | null {
  if (!(error instanceof ApiError) || !error.payload) return null;
  if (typeof error.payload !== "object") return null;
  const code = (error.payload as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

function PriceForm({
  config,
  localFieldId,
  onSaved,
  onClose,
}: Omit<PriceDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const t = useTranslations("insurance_config.dialog");
  const format = useFormatter();
  const uid = useId();
  const year = config.year;
  const [prices, setPrices] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      config.club_types.map((type) => [
        type.club_type_id,
        priceFieldValue(type.unit_cost),
      ]),
    ),
  );
  const [deadline, setDeadline] = useState(config.purchase_deadline ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const money = formatMxn;
  const day = (value: string) =>
    format.dateTime(isoDay(value), { dateStyle: "long", timeZone: "UTC" });

  const locked = config.deadline_locked;
  const yearStart = year?.start_date.slice(0, 10) ?? "";
  const yearEnd = year?.end_date.slice(0, 10) ?? "";

  const submit = async () => {
    if (!year) return;
    const errors: Record<string, string> = {};
    const toSend: Array<{ club_type_id: number; unit_cost: number }> = [];
    for (const type of config.club_types) {
      const parsed = parsePriceInput(prices[type.club_type_id] ?? "");
      if (parsed.kind === "ok") {
        toSend.push({ club_type_id: type.club_type_id, unit_cost: parsed.amount });
      } else if (parsed.kind === "error") {
        errors[`price-${type.club_type_id}`] = t(`errors.price_${parsed.code}`);
      } else if (type.unit_cost !== null) {
        errors[`price-${type.club_type_id}`] = t("errors.priceRequired");
      }
    }
    if (!locked && (!deadline || deadline < yearStart || deadline > yearEnd)) {
      errors.deadline = t("errors.deadlineRange", {
        start: day(yearStart),
        end: day(yearEnd),
      });
    }
    if (Object.keys(errors).length === 0 && toSend.length === 0) {
      setBanner(t("errors.nothingToSave"));
      setFieldErrors({});
      return;
    }
    setFieldErrors(errors);
    setBanner(null);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const saved = await saveInsuranceAnnualConfig(
        {
          purchase_deadline: locked
            ? (config.purchase_deadline ?? deadline).slice(0, 10)
            : deadline,
          prices: toSend,
        },
        localFieldId,
      );
      toast.success(
        t("saved", { year: year.label, field: config.local_field.name }),
      );
      onSaved(saved);
      onClose();
    } catch (error) {
      const code = errorCode(error);
      if (code === INSURANCE_DEADLINE_LOCKED_CODE) setBanner(t("errors.locked"));
      else if (code === INSURANCE_NO_YEAR_CODE) setBanner(t("errors.noYear"));
      else if (error instanceof ApiError && error.status === 403)
        setBanner(t("errors.forbidden"));
      else if (error instanceof ApiError && error.message) setBanner(error.message);
      else setBanner(t("errors.generic"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("title", { year: year?.label ?? "" })}</DialogTitle>
        <DialogDescription>
          {t("description", { field: config.local_field.name })}
        </DialogDescription>
      </DialogHeader>

      {banner ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-destructive text-sm"
        >
          <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>{banner}</span>
        </div>
      ) : null}

      <div className="space-y-4">
        {config.club_types.map((type) => {
          const id = `${uid}-price-${type.club_type_id}`;
          const error = fieldErrors[`price-${type.club_type_id}`];
          const current = unitCostNumber(type.unit_cost);
          const parsed = parsePriceInput(prices[type.club_type_id] ?? "");
          const changed =
            parsed.kind === "ok" && current !== null && parsed.amount !== current;
          return (
            <div key={type.club_type_id} className="space-y-1.5">
              <Label htmlFor={id}>
                <ClubTypeMark name={type.club_type_name} />
              </Label>
              <div className="relative">
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground"
                >
                  $
                </span>
                <Input
                  id={id}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  className="pl-7 tabular-nums"
                  value={prices[type.club_type_id] ?? ""}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={`${id}-hint`}
                  onChange={(event) =>
                    setPrices((previous) => ({
                      ...previous,
                      [type.club_type_id]: event.target.value,
                    }))
                  }
                />
              </div>
              <p id={`${id}-hint`} className="text-muted-foreground text-xs">
                {t("clubsHint", { count: type.clubs_count })}
                {current === null ? ` · ${t("emptyMeansNoPrice")}` : ""}
              </p>
              {error ? (
                <p className="text-destructive text-xs">{error}</p>
              ) : null}
              {changed && type.paid_people_count > 0 && current !== null ? (
                <p
                  role="status"
                  data-testid={`paid-notice-${type.club_type_id}`}
                  className="text-foreground text-xs"
                >
                  {t("paidNotice", {
                    count: type.paid_people_count,
                    price: money(current),
                  })}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <p className="text-muted-foreground text-xs">{t("priceNote")}</p>

      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-deadline`}>{t("deadlineLabel")}</Label>
        {locked ? (
          <>
            <p
              id={`${uid}-deadline`}
              className="font-medium tabular-nums text-sm"
            >
              {config.purchase_deadline ? day(config.purchase_deadline) : "—"}
            </p>
            <p className="flex items-start gap-1.5 text-muted-foreground text-xs">
              <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              <span>{t("deadlineLocked", { year: year?.label ?? "" })}</span>
            </p>
          </>
        ) : (
          <>
            <Input
              id={`${uid}-deadline`}
              type="date"
              value={deadline}
              min={yearStart}
              max={yearEnd}
              aria-invalid={fieldErrors.deadline ? true : undefined}
              aria-describedby={`${uid}-deadline-hint`}
              onChange={(event) => setDeadline(event.target.value)}
            />
            <p
              id={`${uid}-deadline-hint`}
              className="text-muted-foreground text-xs"
            >
              {t("deadlineHint", { start: day(yearStart), end: day(yearEnd) })}
            </p>
            <p className="text-muted-foreground text-xs">{t("deadlineWarning")}</p>
            {fieldErrors.deadline ? (
              <p className="text-destructive text-xs">{fieldErrors.deadline}</p>
            ) : null}
          </>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {t("cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
