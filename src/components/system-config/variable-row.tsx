"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowRight, Check, Clock, ExternalLink, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { SystemConfig } from "@/lib/api/system-config";
import {
  configControl,
  enumOptions,
  isTruthyValue,
  isIntegerType,
  parseFieldList,
  toggleFieldInList,
  type VariableErrorCode,
} from "@/lib/system-config/variables";
import { cn } from "@/lib/utils";

import type { FieldOption, VariableText } from "./use-variable-text";

/** Where a variable owned by the notifications screen is edited. */
export const NOTIFICATIONS_OWNER_HREF = "/dashboard/configuration/notifications/categories";

export interface VariableRowProps {
  config: SystemConfig;
  /** Value on screen: the draft when there is one. */
  value: string;
  dirty: boolean;
  text: VariableText;
  fields: readonly FieldOption[];
  canWrite: boolean;
  /** Already-localised «Sin efecto mientras …» sentence, or null. */
  dormantNote: string | null;
  error: VariableErrorCode | null;
  /** How many earlier changes the history has, or null while unknown. */
  historyCount: number | null;
  onChange: (value: string) => void;
  onUndo: () => void;
  onSave: () => void;
  onOpenHistory: () => void;
}

const READER_KEYS = ["cron", "panel", "app"] as const;

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="rounded-md border bg-background px-1.5 py-0.5 text-muted-foreground text-xs"
    >
      {children}
    </span>
  );
}

export function VariableRow({
  config,
  value,
  dirty,
  text,
  fields,
  canWrite,
  dormantNote,
  error,
  historyCount,
  onChange,
  onUndo,
  onSave,
  onOpenHistory,
}: VariableRowProps) {
  const t = useTranslations("admin.configuration.variables");
  const format = useFormatter();
  const control = configControl(config);
  const id = `variable-${config.config_key}`;
  const label = text.label(config);
  const unit = text.unit(config);
  const owned = Boolean(config.meta?.ownedBy);
  const disabled = !canWrite;
  const readers = config.meta?.readers ?? [];
  const lastChange = config.last_change;
  const showHistory = historyCount === null ? Boolean(lastChange?.at) : historyCount > 0;

  const errorText = !error
    ? null
    : error === "range"
      ? t("errors.range", { min: config.meta?.min ?? 0, max: config.meta?.max ?? 0 })
      : t(`errors.${error}`);

  let input: React.ReactNode;
  if (owned) {
    input = (
      <Button asChild variant="outline" size="sm">
        <Link href={NOTIFICATIONS_OWNER_HREF}>
          <ExternalLink aria-hidden="true" />
          {t("openInNotifications")}
        </Link>
      </Button>
    );
  } else if (control === "boolean") {
    const on = isTruthyValue(value);
    input = (
      <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="text-muted-foreground text-sm">
          {on ? t("values.on") : t("values.off")}
        </span>
        <Switch
          id={id}
          checked={on}
          aria-label={label}
          disabled={disabled}
          onCheckedChange={(checked) => onChange(checked ? "true" : "false")}
        />
      </span>
    );
  } else if (control === "enum") {
    input = (
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={id} className="w-full sm:w-72" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {enumOptions(config.meta).map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {text.optionLabel(config, option.value)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  } else if (control === "fieldList") {
    const selected = parseFieldList(value) ?? [];
    input = (
      <span role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {fields.map((field) => {
          const pressed = selected.includes(field.id);
          return (
            <button
              key={field.id}
              type="button"
              aria-pressed={pressed}
              disabled={disabled}
              onClick={() => onChange(toggleFieldInList(value, field.id))}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
                pressed
                  ? "border-transparent bg-primary-soft font-medium text-primary-soft-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {pressed ? <Check aria-hidden="true" className="size-3" /> : null}
              {field.name}
            </button>
          );
        })}
      </span>
    );
  } else if (control === "number") {
    input = (
      <span className="inline-flex items-center gap-2">
        <Input
          id={id}
          type="number"
          inputMode={isIntegerType(config) ? "numeric" : "decimal"}
          className="w-24"
          min={config.meta?.min ?? undefined}
          max={config.meta?.max ?? undefined}
          value={value}
          disabled={disabled}
          aria-label={label}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {unit ? <span className="text-muted-foreground text-sm">{unit}</span> : null}
      </span>
    );
  } else {
    input = (
      <Input
        id={id}
        className={cn("w-full sm:w-72", control === "json" && "font-mono text-xs")}
        value={value}
        disabled={disabled}
        aria-label={label}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  const effect = text.effect(config, value);

  return (
    <div data-variable={config.config_key} className="space-y-2 px-5 py-4">
      <div className="flex flex-col gap-3 @lg/panel:flex-row @lg/panel:items-start @lg/panel:justify-between @lg/panel:gap-6">
        <div className="min-w-0">
          <Label htmlFor={id} className="font-medium text-sm">
            {label}
          </Label>
          <code className="block break-all font-mono text-muted-foreground text-xs">{config.config_key}</code>
        </div>
        <div className="shrink-0">{input}</div>
      </div>

      {effect ? (
        <p
          className={cn(
            "flex items-start gap-2 text-sm",
            dirty ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {dirty ? (
            <ArrowRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          ) : (
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          )}
          <span>
            {dirty ? <span className="font-medium">{t("onSave")} </span> : null}
            {effect}
            {dormantNote ? <span className="text-muted-foreground"> {dormantNote}</span> : null}
          </span>
        </p>
      ) : null}

      {errorText ? (
        <p id={`${id}-error`} role="alert" className="text-destructive text-xs">
          {errorText}
        </p>
      ) : null}
      {!canWrite && !owned ? (
        <p className="text-muted-foreground text-xs">{t("readOnly")}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-muted-foreground text-xs">
        {READER_KEYS.filter((reader) => readers.includes(reader)).map((reader) => (
          <Chip key={reader}>{t(`readers.${reader}`)}</Chip>
        ))}
        <span className="inline-flex items-center gap-1">
          <Clock aria-hidden="true" className="size-3" />
          {lastChange?.at
            ? t("lastChange", {
                actor: lastChange.actor_name ?? t("someone"),
                date: format.dateTime(new Date(lastChange.at), {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              })
            : t("neverChanged")}
        </span>
        {showHistory ? (
          <button
            type="button"
            onClick={onOpenHistory}
            className="rounded-sm text-foreground underline underline-offset-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {historyCount === null ? t("history.open") : t("history.count", { count: historyCount })}
          </button>
        ) : null}
        {dirty && canWrite ? (
          <span className="ml-auto inline-flex gap-1.5">
            <Button type="button" variant="ghost" size="xs" onClick={onUndo}>
              {t("undo")}
            </Button>
            <Button type="button" size="xs" disabled={Boolean(error)} onClick={onSave}>
              {t("save")}
            </Button>
          </span>
        ) : null}
      </div>
    </div>
  );
}
