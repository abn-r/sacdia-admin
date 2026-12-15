import { normalizeCertificationVersion, type CertificationVersionSummary } from "@/lib/certifications/program";

type GenericRecord = Record<string, unknown>;

/** One certification of `GET /certifications/certifications` (published version only, B3). */
export type CertificationListItem = {
  certification_id: number;
  name: string;
  description: string | null;
  /** Modules of the published version. */
  modules_count: number;
  /** Requirements (sections) of the published version. */
  requirements_count: number;
  version: CertificationVersionSummary | null;
  active: boolean;
};

export type CertificationListPage = {
  items: CertificationListItem[];
  total: number;
};

function count(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0;
}

function extractItems(payload: unknown): GenericRecord[] {
  if (Array.isArray(payload)) return payload as GenericRecord[];
  if (payload && typeof payload === "object") {
    const root = payload as GenericRecord;
    if (Array.isArray(root.data)) return root.data as GenericRecord[];
    const nested = root.data;
    if (nested && typeof nested === "object" && Array.isArray((nested as GenericRecord).data)) {
      return (nested as GenericRecord).data as GenericRecord[];
    }
  }
  return [];
}

function extractTotal(payload: unknown, fallback: number): number {
  if (payload && typeof payload === "object") {
    const meta = (payload as GenericRecord).meta;
    if (meta && typeof meta === "object") {
      const total = Number((meta as GenericRecord).total);
      if (Number.isFinite(total) && total >= 0) return total;
    }
  }
  return fallback;
}

export function normalizeCertificationItem(item: GenericRecord): CertificationListItem {
  return {
    certification_id: count(item.certification_id) || count(item.id),
    name: typeof item.name === "string" ? item.name : "",
    description:
      typeof item.description === "string" && item.description.trim() ? item.description : null,
    modules_count: count(item.modules_count) || (Array.isArray(item.modules) ? item.modules.length : 0),
    requirements_count: count(item.requirements_count),
    version: normalizeCertificationVersion(item.version),
    active: item.active !== false,
  };
}

/** Reads `GET /certifications/certifications` (`{ data: [...], meta: { total } }`). */
export function normalizeCertificationListPage(payload: unknown): CertificationListPage {
  const items = extractItems(payload).map(normalizeCertificationItem);
  return { items, total: extractTotal(payload, items.length) };
}
