/**
 * Turns the `changes` JSON of an audit row into plain entries: what was
 * added, removed or changed. Backends write four shapes:
 *  - `{ before: {...}, after: {...} }` (sometimes with `temporal` and other
 *    metadata, which is ignored): one entry per key whose value differs;
 *  - `{ before: [ids], after: [ids], added: [ids], removed: [ids] }`: one
 *    «added» and one «removed» list entry;
 *  - `{ from_status, to_status, ...rest }`: each from_X/to_X pair is one
 *    entry about X, the rest are flat details;
 *  - flat `{ key: value }` (and a diff per field, `{ name: { from, to } }`).
 * `changes_count` in the backend counts the same things.
 */

/** Codes that have a plain-words translation in `audit.screen.sheet.state`. */
export const AUDIT_KNOWN_STATES = [
  "PENDING",
  "PENDING_REVIEW",
  "IN_REVIEW",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "ACTIVE",
  "INACTIVE",
  "DRAFT",
  "OPEN",
  "CLOSED",
  "COMPLETED",
  "IN_PROGRESS",
  "CANCELLED",
  "EXPIRED",
  "REVOKED",
  "VALIDATED",
  "PAID",
  "DELIVERED",
  "FAILED",
] as const;
export type AuditKnownState = (typeof AUDIT_KNOWN_STATES)[number];

const KNOWN_STATES: ReadonlySet<string> = new Set(AUDIT_KNOWN_STATES);

/** Fields that have a translated name in `audit.screen.sheet.field`. */
export const AUDIT_KNOWN_FIELDS = [
  "status",
  "reason",
  "expires_at",
  "approved_at",
  "resolved_at",
  "created_at",
  "updated_at",
  "name",
  "description",
  "title",
  "notes",
  "comment",
  "active",
  "role_id",
  "role_ids",
  "permission_id",
  "permission_ids",
  "club_id",
  "user_id",
  "section_id",
  "class_id",
  "honor_id",
  "amount",
  "email",
  "phone",
  "start_date",
  "end_date",
  "year",
] as const;
export type AuditKnownField = (typeof AUDIT_KNOWN_FIELDS)[number];

const KNOWN_FIELDS: ReadonlySet<string> = new Set(AUDIT_KNOWN_FIELDS);

export function auditKnownField(field: string): AuditKnownField | null {
  return KNOWN_FIELDS.has(field) ? (field as AuditKnownField) : null;
}

export type AuditChangeValue =
  | { kind: "text"; text: string }
  | { kind: "bool"; value: boolean }
  /** An ISO date; `dateOnly` when there is no time of day worth showing. */
  | { kind: "date"; iso: string; dateOnly: boolean }
  /** A status code with a translation («APPROVED» -> «Aprobada»). */
  | { kind: "state"; code: AuditKnownState }
  /** A list of records that cannot be named: only how many. */
  | { kind: "items"; count: number }
  | { kind: "empty" };

export type AuditChangeEntry = {
  kind: "added" | "removed" | "changed" | "detail" | "addedList" | "removedList";
  /** Raw key as stored; the UI translates or prettifies it. */
  field: string;
  from?: AuditChangeValue;
  to?: AuditChangeValue;
  value?: AuditChangeValue;
  /** `addedList` / `removedList`: how many, and the ones that can be named (never raw ids). */
  count?: number;
  names?: string[];
};

const MAX_TEXT = 160;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const NAME_KEYS = ["name", "title", "label", "nombre"] as const;

function dateValue(raw: string): AuditChangeValue | null {
  if (!ISO_DATE.test(raw) || Number.isNaN(Date.parse(raw))) return null;
  const midnightUtc = /^\d{4}-\d{2}-\d{2}(?:[T ]00:00(?::00(?:\.0+)?)?(?:Z|[+-]00:?00)?)?$/.test(raw);
  return { kind: "date", iso: raw, dateOnly: midnightUtc };
}

export function toChangeValue(raw: unknown): AuditChangeValue {
  if (raw === null || raw === undefined || raw === "") return { kind: "empty" };
  if (typeof raw === "boolean") return { kind: "bool", value: raw };
  if (typeof raw === "string") {
    if (KNOWN_STATES.has(raw)) return { kind: "state", code: raw as AuditKnownState };
    return dateValue(raw) ?? { kind: "text", text: clip(raw) };
  }
  if (typeof raw === "number" || typeof raw === "bigint") return { kind: "text", text: String(raw) };
  if (Array.isArray(raw)) {
    if (raw.length === 0) return { kind: "empty" };
    if (raw.every((item) => typeof item !== "object" || item === null)) {
      return { kind: "text", text: clip(raw.map(String).join(", ")) };
    }
    const names = raw.map(nameOf);
    if (names.every((name): name is string => name !== null)) return { kind: "text", text: clip(names.join(", ")) };
    return { kind: "items", count: raw.length };
  }
  // A record: «name: x, status: y», never the JSON.
  const record = raw as Record<string, unknown>;
  const name = nameOf(record);
  if (name) return { kind: "text", text: clip(name) };
  const pairs = Object.entries(record)
    .filter(([, v]) => !isEmpty(v))
    .map(([k, v]) => `${prettifyChangeField(k)}: ${typeof v === "object" && v !== null ? "…" : String(v)}`);
  return pairs.length === 0 ? { kind: "empty" } : { kind: "text", text: clip(pairs.join(", ")) };
}

function nameOf(item: unknown): string | null {
  if (typeof item === "string") return item;
  if (typeof item !== "object" || item === null || Array.isArray(item)) return null;
  for (const key of NAME_KEYS) {
    const value = (item as Record<string, unknown>)[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

function clip(text: string): string {
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDiffPair(value: unknown): value is { from?: unknown; to?: unknown } {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  return keys.length > 0 && keys.length <= 2 && keys.every((k) => k === "from" || k === "to");
}

function isEmpty(raw: unknown): boolean {
  return raw === null || raw === undefined || raw === "" || (Array.isArray(raw) && raw.length === 0);
}

function sameItem(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const ID_LIKE = /^(?:\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\[REDACTED\])$/i;

/** Items of an id list that a person can read: no UUIDs, no bare numbers. */
function nameableItems(list: unknown[]): string[] {
  return list
    .map(nameOf)
    .filter((name): name is string => name !== null && !ID_LIKE.test(name))
    .map(clip);
}

function listEntries(added: unknown[], removed: unknown[], field = ""): AuditChangeEntry[] {
  const entries: AuditChangeEntry[] = [];
  if (added.length > 0) entries.push({ kind: "addedList", field, count: added.length, names: nameableItems(added) });
  if (removed.length > 0) entries.push({ kind: "removedList", field, count: removed.length, names: nameableItems(removed) });
  return entries;
}

function pairEntry(field: string, from: unknown, to: unknown): AuditChangeEntry | null {
  if (isEmpty(from) && isEmpty(to)) return null;
  if (sameItem(from, to)) return null;
  if (isEmpty(from)) return { kind: "added", field, value: toChangeValue(to) };
  if (isEmpty(to)) return { kind: "removed", field, value: toChangeValue(from) };
  return { kind: "changed", field, from: toChangeValue(from), to: toChangeValue(to) };
}

export function describeAuditChanges(changes: unknown): AuditChangeEntry[] {
  if (!isRecord(changes)) return [];

  // `{ before: {...}, after: {...} }`: compare key by key; metadata (`temporal`, `via`...) is not a change.
  const { before, after } = changes;
  if (isRecord(before) || isRecord(after)) {
    const a = isRecord(before) ? before : {};
    const b = isRecord(after) ? after : {};
    const entries: AuditChangeEntry[] = [];
    for (const field of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const entry = pairEntry(field, a[field], b[field]);
      if (entry) entries.push(entry);
    }
    return entries;
  }

  // `{ added: [...], removed: [...] }` at the top: one entry per direction; `before`/`after` arrays are ignored.
  if (Array.isArray(changes.added) || Array.isArray(changes.removed)) {
    return listEntries(
      Array.isArray(changes.added) ? changes.added : [],
      Array.isArray(changes.removed) ? changes.removed : [],
    );
  }
  if (Array.isArray(before) || Array.isArray(after)) {
    const a = Array.isArray(before) ? before : [];
    const b = Array.isArray(after) ? after : [];
    return listEntries(
      b.filter((item) => !a.some((x) => sameItem(x, item))),
      a.filter((item) => !b.some((x) => sameItem(x, item))),
    );
  }

  return describeFlatChanges(changes);
}

function describeFlatChanges(changes: Record<string, unknown>): AuditChangeEntry[] {
  const entries: AuditChangeEntry[] = [];

  // `from_status` + `to_status`: one change of «status».
  const paired = new Set<string>();
  for (const key of Object.keys(changes)) {
    if (!key.startsWith("from_")) continue;
    const field = key.slice("from_".length);
    if (field && `to_${field}` in changes) {
      paired.add(key);
      paired.add(`to_${field}`);
      const entry = pairEntry(field, changes[key], changes[`to_${field}`]);
      if (entry) entries.push(entry);
    }
  }

  for (const [field, raw] of Object.entries(changes)) {
    if (paired.has(field)) continue;
    if (isDiffPair(raw)) {
      const { from, to } = raw;
      if (Array.isArray(from) || Array.isArray(to)) {
        const before = Array.isArray(from) ? from : [];
        const after = Array.isArray(to) ? to : [];
        for (const item of after) {
          if (!before.some((b) => sameItem(b, item))) {
            entries.push({ kind: "added", field, value: toChangeValue(item) });
          }
        }
        for (const item of before) {
          if (!after.some((a) => sameItem(a, item))) {
            entries.push({ kind: "removed", field, value: toChangeValue(item) });
          }
        }
        continue;
      }
      if (isEmpty(from) && isEmpty(to)) continue;
      if (isEmpty(from)) {
        entries.push({ kind: "added", field, value: toChangeValue(to) });
      } else if (isEmpty(to)) {
        entries.push({ kind: "removed", field, value: toChangeValue(from) });
      } else if (!sameItem(from, to)) {
        entries.push({ kind: "changed", field, from: toChangeValue(from), to: toChangeValue(to) });
      }
      continue;
    }

    // `{ added: [...], removed: [...] }` lists.
    if (isRecord(raw) && ("added" in raw || "removed" in raw)) {
      for (const item of Array.isArray(raw.added) ? raw.added : []) {
        entries.push({ kind: "added", field, value: toChangeValue(item) });
      }
      for (const item of Array.isArray(raw.removed) ? raw.removed : []) {
        entries.push({ kind: "removed", field, value: toChangeValue(item) });
      }
      continue;
    }

    if (isEmpty(raw)) continue;
    entries.push({ kind: "detail", field, value: toChangeValue(raw) });
  }

  return entries;
}

/** `permission_ids` / `memberOfMonth` -> `Permission ids` / `Member of month`. */
export function prettifyChangeField(field: string): string {
  const spaced = field
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_.-]+/g, " ")
    .trim()
    .toLowerCase();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : field;
}
