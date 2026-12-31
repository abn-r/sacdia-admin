"use client";

import { useCallback, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { ReasonFieldHint } from "@/components/shared/reason-field-hint";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { InvestitureRequestPerson } from "@/lib/api/investiture-requests";
import { REVIEW_REASON_MAX, validateReviewReason } from "@/lib/review/reason";
import { ClassInsignia } from "./class-insignia";
import { COMMENT_MAX, type DecisionAction, type Marks } from "./decision-model";
import { PersonStatusChip } from "./person-status-chip";

// One grid for both kinds of row: insignia | text | action. Under 640px the
// action (or the chip) goes under the text, in the text's column.
const ROW_GRID =
  "grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-3.5 px-3.5 py-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] sm:px-4";
const SIDE = "col-start-2 mt-2 sm:col-start-3 sm:row-start-1 sm:mt-0 sm:self-center";

// ─── Pending ─────────────────────────────────────────────────────────────────

interface PendingRowProps {
  person: InvestitureRequestPerson;
  /** The class and, when the card does not say it once, the investiture date. */
  meta: string;
  decidable: boolean;
  mark: Marks[string] | undefined;
  onAction: (action: DecisionAction) => void;
  onPatch: (patch: Partial<Marks[string]>) => void;
}

export function PendingRow({ person, meta, decidable, mark, onAction, onPatch }: PendingRowProps) {
  const t = useTranslations("queues.investitures.detail");
  const name = person.user_name ?? t("person.noName");
  const action = mark?.action ?? "";

  return (
    <li className={ROW_GRID}>
      <ClassInsignia className={person.class_name} />
      <div className="min-w-0 self-center">
        <p className="break-words font-medium text-sm">{name}</p>
        <p className="text-[13px] text-muted-foreground tabular-nums">{meta}</p>
      </div>
      <div className={SIDE}>
        {decidable ? (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            spacing={0}
            value={action}
            aria-label={t("decision.groupLabel", { name })}
            onValueChange={(nextValue) => {
              // Single mode reports "" when the active item is pressed again.
              const target = (nextValue || mark?.action) as DecisionAction | undefined;
              if (target) onAction(target);
            }}
          >
            <ToggleGroupItem
              value="invest"
              className="min-h-10 data-[state=on]:bg-success/10 data-[state=on]:text-success sm:min-h-8"
            >
              {t("decision.invest")}
            </ToggleGroupItem>
            <ToggleGroupItem
              value="reject"
              className="min-h-10 data-[state=on]:bg-destructive/10 data-[state=on]:text-destructive sm:min-h-8"
            >
              {t("decision.reject")}
            </ToggleGroupItem>
          </ToggleGroup>
        ) : (
          <PersonStatusChip status={person.status} />
        )}
      </div>
      {decidable && mark?.action === "invest" && (
        <div className="col-start-2 col-end-[-1] mt-2.5">
          <InvestComment name={name} value={mark.comment} open={mark.commentOpen} onPatch={onPatch} />
        </div>
      )}
      {decidable && mark?.action === "reject" && (
        <div className="col-start-2 col-end-[-1] mt-2.5">
          <RejectReason name={name} value={mark.reason} touched={mark.touched} onPatch={onPatch} />
        </div>
      )}
    </li>
  );
}

function InvestComment({
  name,
  value,
  open,
  onPatch,
}: {
  name: string;
  value: string;
  open: boolean;
  onPatch: (patch: Partial<Marks[string]>) => void;
}) {
  const t = useTranslations("queues.investitures.detail.comment");
  const id = useId();
  const focusOnMount = useFocusOnMount();

  if (!open && value === "") {
    return (
      <Button
        type="button"
        variant="link"
        size="xs"
        className="h-auto p-0"
        onClick={() => onPatch({ commentOpen: true })}
      >
        {t("add")}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs">
        {t("label", { name })}
      </Label>
      <Textarea
        ref={focusOnMount}
        id={id}
        rows={2}
        value={value}
        maxLength={COMMENT_MAX}
        placeholder={t("placeholder")}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onPatch({ comment: event.target.value })}
      />
      <ReasonFieldHint id={`${id}-hint`} value={value} hint={t("hint")} />
    </div>
  );
}

function RejectReason({
  name,
  value,
  touched,
  onPatch,
}: {
  name: string;
  value: string;
  touched: boolean;
  onPatch: (patch: Partial<Marks[string]>) => void;
}) {
  const t = useTranslations("queues.investitures.detail.reject");
  const id = useId();
  const focusOnMount = useFocusOnMount();
  const tooShort = touched && validateReviewReason(value) === "too_short";

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs">
        {t("label", { name })}
      </Label>
      <Textarea
        ref={focusOnMount}
        id={id}
        rows={2}
        value={value}
        maxLength={REVIEW_REASON_MAX}
        placeholder={t("placeholder")}
        aria-invalid={tooShort}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onPatch({ reason: event.target.value })}
        onBlur={() => onPatch({ touched: true })}
      />
      <ReasonFieldHint id={`${id}-hint`} value={value} invalid={tooShort} hint={t("hint")} error={t("tooShort")} />
    </div>
  );
}

// ─── Resolved ────────────────────────────────────────────────────────────────

/** A resolved person: what the system or the authorizer left, as a quote box. */
export function ResolvedRow({
  person,
  meta,
  who,
  quote,
}: {
  person: InvestitureRequestPerson;
  meta: string;
  /** «Lo decidió …»; null when every row in the card shares it. */
  who: string | null;
  quote: { text: string; label?: string } | null;
}) {
  const t = useTranslations("queues.investitures.detail");
  return (
    <li className={ROW_GRID}>
      <ClassInsignia className={person.class_name} />
      <div className="min-w-0 self-center sm:self-start">
        <p className="break-words font-medium text-sm">{person.user_name ?? t("person.noName")}</p>
        <p className="text-[13px] text-muted-foreground tabular-nums">{meta}</p>
        {who ? <p className="text-muted-foreground text-xs leading-4">{who}</p> : null}
        {quote ? (
          <p className="mt-1.5 break-words rounded-lg bg-muted px-3 py-2 text-[13px] leading-[18px]">
            <span>{quote.text}</span>
            {quote.label ? (
              <small className="mt-0.5 block text-muted-foreground text-xs leading-4">{quote.label}</small>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className={SIDE}>
        <PersonStatusChip status={person.status} />
      </div>
    </li>
  );
}

/** The field appears because the person just asked for it (Rechazar, «Agregar comentario»): take the focus once. */
function useFocusOnMount() {
  const done = useRef(false);
  return useCallback((node: HTMLTextAreaElement | null) => {
    if (node && !done.current) {
      done.current = true;
      node.focus();
    }
  }, []);
}
