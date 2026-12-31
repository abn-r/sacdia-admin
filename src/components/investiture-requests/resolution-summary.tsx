"use client";

import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getInvestitureRequestErrorMessageByCode } from "./investiture-request-errors";
import { PersonStatusChip } from "./person-status-chip";
import type {
  InvestitureRequestPerson,
  InvestitureResolution,
} from "@/lib/api/investiture-requests";

export interface ResolutionSummaryProps {
  resolution: InvestitureResolution;
  /** People of the request, used to name `blocked` / `already_resolved` entries. */
  people: InvestitureRequestPerson[];
  onDismiss?: () => void;
}

/** True when the system left someone out of the last confirmation. */
export function hasUnapplied(resolution: InvestitureResolution): boolean {
  return resolution.blocked.length > 0 || resolution.already_resolved.length > 0;
}

/**
 * What the last confirmation did not apply. What it did apply lives in the
 * «Ya resueltas» list and in the banner, so this block only appears on exceptions.
 */
export function ResolutionSummary({ resolution, people, onDismiss }: ResolutionSummaryProps) {
  const t = useTranslations("queues.investitures.detail.unapplied");
  const tErrors = useTranslations("investiture_requests");

  if (!hasUnapplied(resolution)) return null;

  const namesById = new Map(people.map((p) => [p.person_id, p.user_name]));
  const nameOf = (id: string) => namesById.get(id) ?? t("unknownPerson");

  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 rounded-xl bg-muted px-4 py-3 text-sm"
    >
      <div className="space-y-1.5">
        <p className="font-medium text-foreground">{t("title")}</p>
        <ul className="space-y-1">
          {resolution.blocked.map((entry) => (
            <li key={`blocked-${entry.person_id}`}>
              <span className="font-medium">{nameOf(entry.person_id)}</span>
              <span className="text-muted-foreground">
                {" · "}
                {getInvestitureRequestErrorMessageByCode(entry.code, tErrors)}
              </span>
            </li>
          ))}
          {resolution.already_resolved.map((entry) => (
            <li key={`resolved-${entry.person_id}`} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{nameOf(entry.person_id)}</span>
              <PersonStatusChip status={entry.status} />
              <span className="text-muted-foreground">{t("alreadyResolved")}</span>
            </li>
          ))}
        </ul>
      </div>
      {onDismiss && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("dismiss")}
          onClick={onDismiss}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
