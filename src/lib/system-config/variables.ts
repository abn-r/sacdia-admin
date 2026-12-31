import type {
  SystemConfig,
  SystemConfigHistoryEntry,
  SystemConfigMeta,
  SystemConfigTopic,
} from "@/lib/api/system-config";

/**
 * Pure logic of the Variables screen: the type of each variable (D1: the API
 * sends `meta.type` and `config_type`, never `value_type`), the control that
 * fits it, validation against the published range/options, the topic it is
 * listed under, which rows are dormant because of another variable, and the
 * data the Resumen reads. The server validates again (400
 * `SYSTEM_CONFIG_INVALID_VALUE`); this only saves the round trip.
 */

export type VariableControl = "boolean" | "number" | "enum" | "fieldList" | "json" | "text";

/** Type published by the API: `meta.type` first, then `config_type`, then the old `value_type`. */
export function resolveConfigType(config: SystemConfig): string | null {
  const raw = config.meta?.type ?? config.config_type ?? config.value_type;
  return typeof raw === "string" && raw.trim() ? raw.trim().toLowerCase() : null;
}

export function controlFor(valueType: string | null | undefined): VariableControl {
  switch (typeof valueType === "string" ? valueType.trim().toLowerCase() : "") {
    case "boolean":
    case "bool":
      return "boolean";
    case "number":
    case "integer":
    case "int":
    case "float":
      return "number";
    case "enum":
      return "enum";
    case "field_list":
      return "fieldList";
    case "json":
    case "object":
    case "array":
      return "json";
    default:
      return "text";
  }
}

export function configControl(config: SystemConfig): VariableControl {
  return controlFor(resolveConfigType(config));
}

/** Integer-only: the API type is `integer` (or the legacy `int`). `number` may carry decimals. */
export function isIntegerType(config: SystemConfig): boolean {
  const type = resolveConfigType(config);
  return type === "integer" || type === "int";
}

export interface EnumOption {
  value: string;
}

export function enumOptions(meta: SystemConfigMeta | null | undefined): EnumOption[] {
  return (meta?.options ?? [])
    .map((option) => (typeof option === "string" ? option : option?.value))
    .filter((value): value is string => typeof value === "string" && value !== "")
    .map((value) => ({ value }));
}

export type VariableErrorCode =
  | "required"
  | "number"
  | "integer"
  | "range"
  | "option"
  | "json"
  | "fieldList";

export interface VariableRules {
  min?: number | null;
  max?: number | null;
  integer?: boolean;
  options?: readonly string[];
}

export function rulesFor(config: SystemConfig): VariableRules {
  return {
    min: config.meta?.min ?? null,
    max: config.meta?.max ?? null,
    integer: isIntegerType(config),
    options: enumOptions(config.meta).map((option) => option.value),
  };
}

export function validateVariable(
  control: VariableControl,
  raw: string,
  rules: VariableRules = {},
): VariableErrorCode | null {
  const value = raw.trim();
  switch (control) {
    case "boolean":
      return null;
    case "number": {
      if (value === "") return "required";
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) return "number";
      if (rules.integer && !Number.isInteger(parsed)) return "integer";
      const { min, max } = rules;
      if ((min != null && parsed < min) || (max != null && parsed > max)) return "range";
      return null;
    }
    case "enum":
      if (value === "") return "required";
      return rules.options && rules.options.length > 0 && !rules.options.includes(value)
        ? "option"
        : null;
    case "fieldList":
      return parseFieldList(value) ? null : "fieldList";
    case "json":
      if (value === "") return "required";
      try {
        JSON.parse(value);
        return null;
      } catch {
        return "json";
      }
    case "text":
      return value === "" ? "required" : null;
  }
}

export function validateConfigValue(config: SystemConfig, raw: string): VariableErrorCode | null {
  return validateVariable(configControl(config), raw, rulesFor(config));
}

export function isTruthyValue(raw: string): boolean {
  return raw.trim().toLowerCase() === "true";
}

/** `[4, 7]` stored as text; null when the text is not an array of whole numbers. */
export function parseFieldList(raw: string): number[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.every((item) => typeof item === "number" && Number.isInteger(item))
      ? (parsed as number[])
      : null;
  } catch {
    return null;
  }
}

export function toggleFieldInList(raw: string, fieldId: number): string {
  const ids = parseFieldList(raw) ?? [];
  const next = ids.includes(fieldId) ? ids.filter((id) => id !== fieldId) : [...ids, fieldId];
  return JSON.stringify(next.sort((a, b) => a - b));
}

// ─── Topics ───────────────────────────────────────────────────────────────────

export const TOPIC_ORDER: readonly SystemConfigTopic[] = [
  "investiture",
  "reports",
  "ranking",
  "membership",
  "finance",
  "notifications",
];

export type VariableTopic = SystemConfigTopic | "other";

const PREFIX_TOPIC: Record<string, SystemConfigTopic> = {
  investiture: "investiture",
  reports: "reports",
  ranking: "ranking",
  member_ranking: "ranking",
  scoring: "ranking",
  membership: "membership",
  field_payment_orders: "finance",
  field_payment_orders_v1: "finance",
  notifications: "notifications",
};

export function keyPrefix(key: string): string {
  const dot = key.indexOf(".");
  return dot > 0 ? key.slice(0, dot) : key;
}

/** `meta.topic` when the API sent it; otherwise a best guess from the key prefix. */
export function topicOf(config: SystemConfig): VariableTopic {
  const topic = config.meta?.topic;
  if (topic && (TOPIC_ORDER as readonly string[]).includes(topic)) return topic as SystemConfigTopic;
  return PREFIX_TOPIC[keyPrefix(config.config_key)] ?? "other";
}

export interface TopicGroup {
  topic: VariableTopic;
  configs: SystemConfig[];
}

/** Topics in the product order; keys inside a topic keep the order the API sent. */
export function groupByTopic(configs: readonly SystemConfig[]): TopicGroup[] {
  const buckets = new Map<VariableTopic, SystemConfig[]>();
  for (const config of configs) {
    const topic = topicOf(config);
    const list = buckets.get(topic);
    if (list) list.push(config);
    else buckets.set(topic, [config]);
  }
  const order: VariableTopic[] = [...TOPIC_ORDER, "other"];
  return order.flatMap((topic) => {
    const list = buckets.get(topic);
    return list ? [{ topic, configs: list }] : [];
  });
}

// ─── Dependencies ─────────────────────────────────────────────────────────────

export interface VariableDependency {
  /** Variable this one depends on. */
  on: string;
  /** Value of `on` that makes this variable matter. */
  when: string;
  /** Why it is dormant otherwise (selects the i18n sentence). */
  reason: "off" | "notTopN";
}

const DEPENDENCIES: Readonly<Record<string, VariableDependency>> = {
  "reports.auto_generate_day": {
    on: "reports.auto_generate_enabled",
    when: "true",
    reason: "off",
  },
  "member_ranking.top_n": {
    on: "member_ranking.member_visibility",
    when: "self_and_top_n",
    reason: "notTopN",
  },
};

/**
 * The dependency that leaves this variable without effect right now, or null.
 * `valueOf` returns the draft when there is one, so the note follows the edit.
 */
export function dormantBecause(
  key: string,
  valueOf: (key: string) => string | undefined,
): VariableDependency | null {
  const dependency = DEPENDENCIES[key];
  if (!dependency) return null;
  const current = valueOf(dependency.on);
  // Parent not in the list: do not claim anything about it.
  if (current === undefined) return null;
  return current === dependency.when ? null : dependency;
}

// ─── Search and summary ───────────────────────────────────────────────────────

/** Case-insensitive match over the label, the key, the readers and the topic words. */
export function matchesQuery(haystack: readonly string[], query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return haystack.join(" ").toLowerCase().includes(needle);
}

export interface VariablesSummary {
  total: number;
  /** Most recent `last_change` among all variables; null when none has one. */
  lastChange: { key: string; at: string; actorName: string | null } | null;
}

export function summarizeVariables(configs: readonly SystemConfig[]): VariablesSummary {
  let lastChange: VariablesSummary["lastChange"] = null;
  for (const config of configs) {
    const change = config.last_change;
    if (!change?.at) continue;
    if (!lastChange || Date.parse(change.at) > Date.parse(lastChange.at)) {
      lastChange = { key: config.config_key, at: change.at, actorName: change.actor_name ?? null };
    }
  }
  return { total: configs.length, lastChange };
}

// ─── Effect sentences ─────────────────────────────────────────────────────────

/** `reports.auto_generate_day` → `reports_auto_generate_day`: dots are nesting in message files. */
export function messageId(key: string): string {
  return key.replace(/\./g, "_");
}

export interface EffectDescriptor {
  /** Path under `admin.configuration.variables.catalog.<id>`. */
  path: string;
  values: Record<string, string | number>;
}

/**
 * Which sentence says what the variable does with `value`. Booleans have an
 * on/off pair, enums one sentence per option, integers and field lists one
 * sentence with the value (or the count of fields) filled in.
 */
export function effectDescriptor(config: SystemConfig, value: string): EffectDescriptor {
  switch (configControl(config)) {
    case "boolean":
      return { path: isTruthyValue(value) ? "effectOn" : "effectOff", values: {} };
    case "enum":
      return { path: `effect.${value}`, values: { value } };
    case "fieldList":
      return { path: "effect", values: { count: parseFieldList(value)?.length ?? 0 } };
    default:
      return { path: "effect", values: { value: value.trim() } };
  }
}

// ─── History ──────────────────────────────────────────────────────────────────

/** History is newest first; this keeps it that way even if the API changes order. */
export function sortHistory(entries: readonly SystemConfigHistoryEntry[]): SystemConfigHistoryEntry[] {
  return [...entries].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
