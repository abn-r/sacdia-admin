"use client";

import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { useMaterialsErrorMessage } from "@/components/materials/use-materials-error";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { adjustStock } from "@/lib/api/materials";
import { stockPreview } from "@/lib/materials/catalog-state";
import { cn } from "@/lib/utils";
import type { MaterialStockMode } from "@/lib/types/materials";

export type StockTarget = {
  productId: string;
  title: string;
  stock: number;
  /** Present when the product has variants: C6 adjusts one option at a time. */
  option?: { id: string; label: string };
};

/**
 * The figure of a stock cell. Operators press it to open the adjust popover;
 * everyone else reads a plain number (no disabled control).
 */
export function StockFigure({ target, canAdjust }: { target: StockTarget; canAdjust: boolean }) {
  if (!canAdjust) {
    return <span className="font-medium tabular-nums text-foreground">{target.stock}</span>;
  }
  return <StockAdjust target={target} />;
}

/** Stock popover (C6): Sumar / Restar / Fijar with a live «Quedarán». Esc or Cancelar leave it unchanged. */
export function StockAdjust({ target }: { target: StockTarget }) {
  const t = useTranslations("materials.catalog.stock");
  const errors = useMaterialsErrorMessage();
  const router = useRouter();
  const inputId = useId();
  const resultId = useId();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<MaterialStockMode>("add");
  const [qty, setQty] = useState("");
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  function reset() {
    setMode("add");
    setQty("");
    setServerError(null);
    setSubmitted(false);
  }

  const preview = stockPreview(target.stock, mode, qty);
  const emptyOrZero = qty.trim() === "" || (mode !== "set" && /^0+$/.test(qty.trim()));
  const invalid = preview.kind !== "ok" || (submitted && emptyOrZero);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setServerError(null);
    if (preview.kind !== "ok" || emptyOrZero) {
      document.getElementById(inputId)?.focus();
      return;
    }
    setSaving(true);
    try {
      await adjustStock(target.productId, {
        mode,
        qty: Number.parseInt(qty.trim(), 10),
        ...(target.option ? { variant_option_id: target.option.id } : {}),
      });
      setOpen(false);
      reset();
      toast.success(
        target.option
          ? t("savedOption", { title: target.title, option: target.option.label, from: target.stock, to: preview.result })
          : t("saved", { title: target.title, from: target.stock, to: preview.result }),
      );
      router.refresh();
    } catch (error) {
      setServerError(errors.fromError(error, "stock").message);
      document.getElementById(inputId)?.focus();
    } finally {
      setSaving(false);
    }
  }

  let resultLine: ReactNode;
  if (preview.kind === "integer") {
    resultLine = (
      <>
        <span>{t("integer")}</span>
        <b>—</b>
      </>
    );
  } else if (preview.kind === "negative") {
    resultLine = (
      <>
        <span>{t("negative")}</span>
        <b className="tabular-nums">{preview.result}</b>
      </>
    );
  } else {
    resultLine = (
      <>
        <span>{t("result")}</span>
        <b className="tabular-nums">{preview.result}</b>
      </>
    );
  }

  const triggerLabel = target.option
    ? t("triggerOption", { count: target.stock, title: target.title, option: target.option.label })
    : t("trigger", { count: target.stock, title: target.title });

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 font-medium tabular-nums"
          aria-label={triggerLabel}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {target.stock}
          <Pencil className="size-3.5 text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-72"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        aria-labelledby={`${inputId}-title`}
      >
        <form noValidate onSubmit={save} className="flex flex-col gap-3">
          <div className="space-y-0.5">
            <h3 id={`${inputId}-title`} className="font-semibold tracking-tight text-foreground">
              {target.option ? t("titleOption", { option: target.option.label }) : t("title")}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t.rich("line", {
                title: target.title,
                count: target.stock,
                b: (chunks) => <b className="font-semibold tabular-nums text-foreground">{chunks}</b>,
              })}
            </p>
          </div>
          <Segmented<MaterialStockMode>
            label={t("mode")}
            value={mode}
            fill
            onChange={(value) => {
              setMode(value);
              setServerError(null);
              document.getElementById(inputId)?.focus();
            }}
            options={[
              { value: "add", label: t("add") },
              { value: "subtract", label: t("subtract") },
              { value: "set", label: t("set") },
            ]}
          />
          <div>
            <label htmlFor={inputId} className="sr-only">
              {t("qty")}
            </label>
            <Input
              id={inputId}
              autoFocus
              inputMode="numeric"
              autoComplete="off"
              placeholder={mode === "set" ? String(target.stock) : "0"}
              value={qty}
              aria-invalid={invalid || serverError !== null || undefined}
              aria-describedby={resultId}
              className="text-lg tabular-nums"
              onChange={(e) => {
                setQty(e.target.value);
                setServerError(null);
              }}
            />
          </div>
          <div
            id={resultId}
            aria-live="polite"
            className={cn(
              "flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm",
              preview.kind !== "ok" ? "text-destructive" : "text-muted-foreground",
              "[&_b]:font-semibold [&_b]:text-foreground",
              preview.kind !== "ok" && "[&_b]:text-destructive",
            )}
          >
            {resultLine}
          </div>
          {serverError ? (
            <p role="alert" className="text-sm text-destructive">
              {serverError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => {
                setOpen(false);
                reset();
              }}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" size="sm" loading={saving}>
              {t("save")}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
