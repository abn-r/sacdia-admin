"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import type { SystemConfig } from "@/lib/api/system-config";
import {
  configControl,
  effectDescriptor,
  enumOptions,
  messageId,
  parseFieldList,
} from "@/lib/system-config/variables";

type Values = Record<string, string | number | ((chunks: ReactNode) => ReactNode)>;

/** next-intl in strict mode types every key; the catalog is keyed by the variable's key, so it is read untyped. */
interface LooseTranslator {
  (key: string, values?: Record<string, string | number>): string;
  has(key: string): boolean;
  rich(key: string, values?: Values): ReactNode;
}

const bold = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

export interface FieldOption {
  id: number;
  name: string;
}

export interface VariableText {
  label(config: SystemConfig): string;
  /** What the variable does with `value`; falls back to the API description. */
  effect(config: SystemConfig, value: string): ReactNode;
  unit(config: SystemConfig): string | null;
  /** The value as a person says it («Prendido», «5 días», «Valle Central»). */
  showValue(config: SystemConfig, raw: string): string;
  optionLabel(config: SystemConfig, value: string): string;
}

/** Spanish (or the active locale) words for each variable, keyed by `config_key`. Unknown keys fall back to the description. */
export function useVariableText(fields: readonly FieldOption[] = []): VariableText {
  const t = useTranslations("admin.configuration.variables") as unknown as LooseTranslator;

  const base = (config: SystemConfig) => `catalog.${messageId(config.config_key)}`;

  const label: VariableText["label"] = (config) => {
    const key = `${base(config)}.label`;
    return t.has(key) ? t(key) : config.description?.trim() || config.config_key;
  };

  const unit: VariableText["unit"] = (config) => {
    const key = `${base(config)}.unit`;
    if (t.has(key)) return t(key);
    const raw = config.meta?.unit;
    if (!raw) return null;
    return t.has(`units.${raw}`) ? t(`units.${raw}`) : raw;
  };

  const optionLabel: VariableText["optionLabel"] = (config, value) => {
    const key = `${base(config)}.options.${value}`;
    return t.has(key) ? t(key) : value;
  };

  const effect: VariableText["effect"] = (config, value) => {
    const { path, values } = effectDescriptor(config, value);
    const key = `${base(config)}.${path}`;
    if (t.has(key)) return t.rich(key, { ...values, b: bold });
    return config.description?.trim() ?? "";
  };

  const showValue: VariableText["showValue"] = (config, raw) => {
    switch (configControl(config)) {
      case "boolean":
        return raw.trim().toLowerCase() === "true" ? t("values.on") : t("values.off");
      case "enum":
        return enumOptions(config.meta).some((option) => option.value === raw)
          ? optionLabel(config, raw)
          : raw;
      case "fieldList": {
        const ids = parseFieldList(raw);
        if (!ids) return raw;
        if (ids.length === 0) return t("values.noFields");
        return ids.map((id) => fields.find((field) => field.id === id)?.name ?? `#${id}`).join(", ");
      }
      case "json":
        return config.meta?.ownedBy ? t("values.perType") : raw;
      case "number": {
        const suffix = unit(config);
        return suffix ? `${raw} ${suffix}` : raw;
      }
      default:
        return raw;
    }
  };

  return { label, effect, unit, showValue, optionLabel };
}
