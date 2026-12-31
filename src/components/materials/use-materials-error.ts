"use client";

import { useTranslations } from "next-intl";
import {
  describeMaterialsError,
  type MaterialsAction,
  type MaterialsErrorDescription,
} from "@/lib/materials/errors";

type LooseTranslator = (key: string, values?: Record<string, string | number>) => string;

/** Words of a failed Materiales request (see `lib/materials/errors.ts`). */
export function useMaterialsErrorMessage() {
  const t = useTranslations("materials.order.errors") as unknown as LooseTranslator;
  return {
    fromDescription: (description: MaterialsErrorDescription) => t(description.key, description.values),
    fromError: (
      error: unknown,
      action: MaterialsAction,
      lines?: Parameters<typeof describeMaterialsError>[2],
    ) => {
      const description = describeMaterialsError(error, action, lines);
      return { description, message: t(description.key, description.values) };
    },
  };
}
