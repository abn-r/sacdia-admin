"use client";

import { useTranslations } from "next-intl";
import { REVIEW_REASON_MAX, REVIEW_REASON_MIN } from "@/lib/review/reason";

export interface ReasonFieldHintProps {
  /** Id for the hint element; wire it to the field with `aria-describedby`. */
  id: string;
  /** Raw field value (counter shows its length). */
  value: string;
  /** Show the inline "too short" error instead of the hint. */
  invalid?: boolean;
  /** Overrides the default hint text (e.g. optional-on-approve wording). */
  hint?: string;
  /** Overrides the default error text. */
  error?: string;
}

/**
 * Hint line + character counter under a mandatory review reason field.
 * Pair it with `REVIEW_REASON_MAX` as `maxLength` and `validateReviewReason`.
 */
export function ReasonFieldHint({ id, value, invalid = false, hint, error }: ReasonFieldHintProps) {
  const t = useTranslations("shared.kit.reason");
  return (
    <div id={id} className="flex items-start justify-between gap-3 text-xs">
      {invalid ? (
        <span role="alert" className="text-destructive">
          {error ?? t("tooShort", { min: REVIEW_REASON_MIN })}
        </span>
      ) : (
        <span className="text-muted-foreground">
          {hint ?? t("hint", { min: REVIEW_REASON_MIN, max: REVIEW_REASON_MAX })}
        </span>
      )}
      <span className="shrink-0 tabular-nums text-muted-foreground">
        {t("counter", { count: value.length, max: REVIEW_REASON_MAX })}
      </span>
    </div>
  );
}
