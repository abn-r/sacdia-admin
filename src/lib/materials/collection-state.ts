import type { MaterialCollectionItem } from "@/lib/types/materials";

/** «Campo Norte» → «Norte» for the title «Cobro y entrega · Norte». */
export function shortFieldName(name: string): string {
  return name.replace(/^Campo\s+/i, "").trim() || name;
}

export type OverrideErrors = Partial<Record<"bank" | "holder" | "clabe", { key: string; count?: number }>>;

/** Checks «Otra cuenta para materiales» before K2 (the API answers 400 override_account_incomplete). */
export function validateOverride(values: { bank: string; holder: string; clabe: string }): OverrideErrors {
  const errors: OverrideErrors = {};
  if (!values.bank.trim()) errors.bank = { key: "bankRequired" };
  if (!values.holder.trim()) errors.holder = { key: "holderRequired" };
  const clabe = values.clabe.replace(/\s+/g, "");
  if (!clabe) errors.clabe = { key: "clabeEmpty" };
  else if (!/^\d{18}$/.test(clabe)) errors.clabe = { key: "clabeLength", count: clabe.length };
  return errors;
}

/** «$85.50» or «85» → centavos; `null` when it is not 0 or more with up to two decimals. */
export function pesosToCentavos(raw: string): number | null {
  const text = raw.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, cents = ""] = text.split(".");
  return Number.parseInt(whole!, 10) * 100 + Number.parseInt(cents.padEnd(2, "0") || "0", 10);
}

export function centavosToPesos(centavos: number): string {
  const whole = Math.floor(centavos / 100);
  const cents = centavos % 100;
  return cents === 0 ? String(whole) : `${whole}.${String(cents).padStart(2, "0")}`;
}

/** Validates the «Entrega» modal: a pickup address, when given, is 10 characters or more. */
export function validateDelivery(values: { shipping: string; pickup: string }) {
  const errors: Partial<Record<"shipping" | "pickup", string>> = {};
  if (pesosToCentavos(values.shipping) === null) errors.shipping = "shippingInvalid";
  const pickup = values.pickup.trim();
  if (pickup.length > 0 && pickup.length < 10) errors.pickup = "pickupShort";
  return errors;
}

/** K1 sends fields without an account first; keep that order and say how many are ready. */
export function collectionSummary(items: readonly MaterialCollectionItem[]) {
  const missing = items.filter((i) => i.account_status === "missing");
  return { ready: items.length - missing.length, total: items.length, missing: missing.map((i) => i.local_field.name) };
}
