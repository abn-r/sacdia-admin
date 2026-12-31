import { useMemo } from "react";
import { useLocale } from "next-intl";
import { localeToBcp47 } from "@/lib/format-locale";

/**
 * Finance amounts are whole pesos (MXN): `14250` is "$14,250", never "$14,250.00".
 * One formatter for every Finanzas screen; the panel-wide currency format is
 * untouched.
 */
export function formatPesos(amount: number, locale: string = "es"): string {
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat(localeToBcp47(locale), {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

/** `+$1,200`, `−$300` or `$0`: the sign carries the meaning, not only the colour. */
export function formatSignedPesos(value: number, locale: string = "es"): string {
  if (value > 0) return `+${formatPesos(value, locale)}`;
  if (value < 0) return `−${formatPesos(Math.abs(value), locale)}`;
  return formatPesos(0, locale);
}

/** Balance style: only a negative figure carries a sign (the minus). */
export function formatBalancePesos(value: number, locale: string = "es"): string {
  return value < 0
    ? `−${formatPesos(Math.abs(value), locale)}`
    : formatPesos(value, locale);
}

export type FinanceMoney = {
  /** `$14,250` (absolute figure as given). */
  plain: (amount: number) => string;
  /** `+$1,200` / `−$300`. */
  signed: (amount: number) => string;
  /** `$1,200` or `−$300` (balances). */
  balance: (amount: number) => string;
};

export function useFinanceMoney(): FinanceMoney {
  const locale = useLocale();
  return useMemo(
    () => ({
      plain: (amount) => formatPesos(amount, locale),
      signed: (amount) => formatSignedPesos(amount, locale),
      balance: (amount) => formatBalancePesos(amount, locale),
    }),
    [locale],
  );
}
