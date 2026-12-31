"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { InventoryConditionChip } from "@/components/inventory/inventory-condition-mark";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  INVENTORY_CONDITIONS,
  updateInventoryItem,
  type InventoryCondition,
  type InventoryOverviewItem,
} from "@/lib/api/inventory";
import { describeInventoryError } from "@/lib/inventory/errors";

/** Message for a failed inventory write, in the reader's language. */
export function useInventoryErrorMessage() {
  const t = useTranslations("inventory.club.errors");
  return (error: unknown) => t(describeInventoryError(error));
}

/** Parses the quantity field: a whole number, 0 or more. */
export function parseAmount(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(n) ? n : null;
}

/**
 * Condition cell. Whoever can update opens «Cambiar estado»; everyone else
 * reads the condition (no disabled control).
 */
export function ConditionCell({ item, canUpdate }: { item: InventoryOverviewItem; canUpdate: boolean }) {
  if (!canUpdate) return <InventoryConditionChip condition={item.condition} />;
  return <ConditionPopover item={item} />;
}

function ConditionPopover({ item }: { item: InventoryOverviewItem }) {
  const t = useTranslations("inventory.club");
  const tc = useTranslations("inventory.condition");
  const router = useRouter();
  const errorMessage = useInventoryErrorMessage();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<InventoryCondition>(item.condition);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (value === item.condition) {
      setOpen(false);
      toast(t("noChanges"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateInventoryItem(item.inventory_id, { condition: value });
      setOpen(false);
      toast.success(t("condition.saved", { name: item.name, from: tc(item.condition), to: tc(value) }));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        setOpen(next);
        if (next) {
          setValue(item.condition);
          setError(null);
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className="-mx-1 inline-flex min-h-8 items-center rounded-md px-1 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label={t("condition.trigger", { condition: tc(item.condition), name: item.name })}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <InventoryConditionChip condition={item.condition} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-72"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <form noValidate onSubmit={save} className="space-y-3">
          <div className="space-y-0.5">
            <h3 id={titleId} className="text-sm font-semibold tracking-tight text-foreground">
              {t("condition.title")}
            </h3>
            <p className="text-sm text-muted-foreground">{item.name}</p>
          </div>
          <Segmented<InventoryCondition>
            label={t("columns.condition")}
            value={value}
            onChange={setValue}
            fill
            options={INVENTORY_CONDITIONS.map((c) => ({ value: c, label: tc(c) }))}
          />
          <p className="text-xs text-muted-foreground">{t("condition.note")}</p>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {t("save")}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

/** Quantity cell: a pencil button for whoever can update, a plain number otherwise. */
export function AmountCell({ item, canUpdate }: { item: InventoryOverviewItem; canUpdate: boolean }) {
  if (!canUpdate) return <span className="font-medium tabular-nums text-foreground">{item.amount}</span>;
  return <AmountPopover item={item} />;
}

function AmountPopover({ item }: { item: InventoryOverviewItem }) {
  const t = useTranslations("inventory.club");
  const router = useRouter();
  const errorMessage = useInventoryErrorMessage();
  const titleId = useId();
  const inputId = useId();
  const resultId = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(item.amount));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsed = parseAmount(value);
  const result =
    parsed === null
      ? t("amount.invalid")
      : parsed === item.amount
        ? t("amount.note")
        : t("amount.result", { from: item.amount, to: parsed });

  const step = (delta: number) => {
    const base = parsed ?? item.amount;
    setValue(String(Math.max(0, base + delta)));
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (parsed === null) {
      document.getElementById(inputId)?.focus();
      return;
    }
    if (parsed === item.amount) {
      setOpen(false);
      toast(t("noChanges"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateInventoryItem(item.inventory_id, { amount: parsed });
      setOpen(false);
      toast.success(t("amount.saved", { name: item.name, from: item.amount, to: parsed }));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      document.getElementById(inputId)?.focus();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        setOpen(next);
        if (next) {
          setValue(String(item.amount));
          setError(null);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 font-medium tabular-nums"
          aria-label={t("amount.trigger", { count: item.amount, name: item.name })}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {item.amount}
          <Pencil className="size-3.5 text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-72"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <form noValidate onSubmit={save} className="space-y-3">
          <div className="space-y-0.5">
            <h3 id={titleId} className="text-sm font-semibold tracking-tight text-foreground">
              {t("amount.title")}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t.rich("amount.has", {
                name: item.name,
                count: item.amount,
                b: (chunks) => <b className="font-semibold text-foreground tabular-nums">{chunks}</b>,
              })}
            </p>
          </div>
          <AmountStepper
            inputId={inputId}
            describedBy={resultId}
            value={value}
            invalid={parsed === null}
            onChange={setValue}
            onStep={step}
            label={t("amount.label")}
            decreaseLabel={t("amount.decrease")}
            increaseLabel={t("amount.increase")}
          />
          <p
            id={resultId}
            aria-live="polite"
            className={parsed === null ? "text-xs text-destructive" : "text-xs text-muted-foreground"}
          >
            {result}
          </p>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {t("save")}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

/**
 * − / + around a numeric field. The signs are text: the icon set has no plain
 * minus (its `Minus` alias draws an alarm clock).
 */
export function AmountStepper({
  inputId,
  describedBy,
  value,
  invalid,
  onChange,
  onStep,
  label,
  decreaseLabel,
  increaseLabel,
}: {
  inputId: string;
  describedBy?: string;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
  onStep: (delta: number) => void;
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const atZero = parseAmount(value) === 0;
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label={decreaseLabel}
        disabled={atZero}
        onClick={() => onStep(-1)}
      >
        <span aria-hidden="true" className="text-base leading-none">
          −
        </span>
      </Button>
      <Input
        id={inputId}
        inputMode="numeric"
        value={value}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="h-8 w-20 text-center tabular-nums"
        onChange={(e) => onChange(e.target.value)}
      />
      <Button type="button" variant="outline" size="icon-sm" aria-label={increaseLabel} onClick={() => onStep(1)}>
        <span aria-hidden="true" className="text-base leading-none">
          +
        </span>
      </Button>
    </div>
  );
}
