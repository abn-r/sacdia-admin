"use client";

import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import {
  COTEJO_KEYS,
  type CotejoKey,
  type CotejoMark,
  type CotejoMarks,
} from "@/components/institutional-certificate-requests/institutional-request-model";
import { cn } from "@/lib/utils";

/**
 * "Coteja con el documento": the person declared four things (name, class, date,
 * signatures and seal) and the reviewer marks each as matching or not. Marks live
 * only in the page: a "No" writes the rejection reason, nothing else is saved.
 */
export function InstitutionalRequestCotejo({
  values,
  marks,
  onMark,
}: {
  /** What the person declared for each point. */
  values: Record<CotejoKey, string>;
  marks: CotejoMarks;
  onMark: (key: CotejoKey, mark: CotejoMark | undefined) => void;
}) {
  const t = useTranslations("institutional_certificate_requests.detail.cotejo");
  const done = COTEJO_KEYS.filter((key) => marks[key]).length;
  const failed = COTEJO_KEYS.some((key) => marks[key] === "no");

  return (
    <section aria-labelledby="gm-cotejo" className="rounded-xl bg-card p-4 shadow-card">
      <h2 id="gm-cotejo" className="flex items-baseline gap-2 font-semibold text-sm tracking-tight">
        {t("title")}
        <span className="font-normal text-muted-foreground tabular-nums">
          {t("progress", { done, total: COTEJO_KEYS.length })}
        </span>
      </h2>
      <ul className="mt-2 flex flex-col">
        {COTEJO_KEYS.map((key) => {
          const mark = marks[key];
          const label = t(`fields.${key}`);
          return (
            <li key={key} className="flex flex-wrap items-center justify-between gap-2.5 border-t py-2 first:border-t-0 first:pt-0.5">
              <div className="min-w-0">
                <p className="text-muted-foreground text-xs">{label}</p>
                <p className="truncate font-medium text-sm">{values[key]}</p>
              </div>
              <div role="group" aria-label={label} className="inline-flex shrink-0 gap-0.5 rounded-lg bg-muted p-0.5">
                <MarkButton
                  pressed={mark === "ok"}
                  tone="ok"
                  onClick={() => onMark(key, mark === "ok" ? undefined : "ok")}
                  icon={<Check className="size-3.5" aria-hidden="true" />}
                  label={t("match")}
                />
                <MarkButton
                  pressed={mark === "no"}
                  tone="no"
                  onClick={() => onMark(key, mark === "no" ? undefined : "no")}
                  icon={<X className="size-3.5" aria-hidden="true" />}
                  label={t("no")}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {failed ? (
        <p role="status" className="mt-3 text-sm">
          <b className="font-medium text-destructive">{t("mismatchTitle")}</b> {t("mismatchBody")}
        </p>
      ) : null}
    </section>
  );
}

function MarkButton({
  pressed,
  tone,
  onClick,
  icon,
  label,
}: {
  pressed: boolean;
  tone: "ok" | "no";
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-md px-2 font-medium text-muted-foreground text-xs outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
        pressed && tone === "ok" && "bg-success/15 text-success",
        pressed && tone === "no" && "bg-destructive/15 text-destructive",
      )}
    >
      {pressed ? icon : null}
      {label}
    </button>
  );
}
