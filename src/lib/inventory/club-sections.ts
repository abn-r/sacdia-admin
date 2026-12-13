import type { InstanceType } from "@/lib/api/inventory";

type AnyRecord = Record<string, unknown>;

/** `instanceType` the inventory create endpoint expects for a club type. */
export function clubTypeIdToInstanceType(clubTypeId: number): InstanceType {
  if (clubTypeId === 1) return "adv";
  if (clubTypeId === 3) return "mg";
  return "pathf";
}

export function extractArray(payload: unknown): AnyRecord[] {
  if (Array.isArray(payload)) return payload as AnyRecord[];
  if (payload && typeof payload === "object") {
    const root = payload as AnyRecord;
    if (Array.isArray(root.data)) return root.data as AnyRecord[];
  }
  return [];
}
