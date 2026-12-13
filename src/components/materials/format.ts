import type { DateTimeFormatOptions } from "next-intl";
import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";

/** Centavos as MXN for sentences (`MoneyFormat` renders the same inside JSX). */
export function formatMaterialsMoney(centavos: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(centavos / 100);
}

/** Short date «3 dic» in the display time zone. */
export const SHORT_DATE: DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  timeZone: SACDIA_DISPLAY_TIMEZONE,
};

/** Date and time «9 dic 2026, 21:14». */
export const DATE_TIME: DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: SACDIA_DISPLAY_TIMEZONE,
};

/** Long date «9 de diciembre de 2026». */
export const LONG_DATE: DateTimeFormatOptions = {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: SACDIA_DISPLAY_TIMEZONE,
};

/** CLABE in groups «021 180 06543210987 6» as the bank prints it. */
export function formatClabe(clabe: string | null | undefined): string {
  if (!clabe) return "";
  const c = clabe.replace(/\s+/g, "");
  if (c.length !== 18) return c;
  return `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6, 17)} ${c.slice(17)}`;
}

export function maskClabe(clabe: string | null | undefined): string {
  return clabe ? `•••• ${clabe.slice(-4)}` : "";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
