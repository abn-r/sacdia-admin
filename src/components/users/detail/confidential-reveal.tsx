"use client";

import { useState, type ReactNode } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

interface ConfidentialRevealProps {
  /** Group title, e.g. «Salud y emergencia». */
  title: string;
  /** What is behind the button, in one sentence. */
  hiddenText: string;
  children: ReactNode;
}

/**
 * Confidential data (health, emergency contacts) stays folded until the viewer
 * asks for it, so it is never on screen by accident. Resets on each visit.
 */
export function ConfidentialReveal({ title, hiddenText, children }: ConfidentialRevealProps) {
  const t = useTranslations("people.userDetail.confidential");
  const [shown, setShown] = useState(false);

  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="font-semibold text-base tracking-tight">{title}</h2>
        <span className="inline-flex h-5 items-center gap-1 rounded-full bg-muted px-2 text-muted-foreground text-xs">
          <Lock className="size-3" aria-hidden="true" />
          {t("label")}
        </span>
        {shown ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => setShown(false)}
          >
            <EyeOff />
            {t("hide")}
          </Button>
        ) : null}
      </div>
      {shown ? (
        children
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-card p-3.5 shadow-card">
          <div className="min-w-0 flex-1 text-sm">
            <b className="font-semibold">{t("hiddenTitle")}</b>{" "}
            <span className="text-muted-foreground">{hiddenText}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setShown(true)}>
            <Eye />
            {t("show")}
          </Button>
        </div>
      )}
    </section>
  );
}

/** The viewer's role carries no access to this confidential group: say so instead of hiding it silently. */
export function ConfidentialLocked({ title, text }: { title: string; text: string }) {
  const t = useTranslations("people.userDetail.confidential");
  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="font-semibold text-base tracking-tight">{title}</h2>
        <span className="inline-flex h-5 items-center gap-1 rounded-full bg-muted px-2 text-muted-foreground text-xs">
          <Lock className="size-3" aria-hidden="true" />
          {t("label")}
        </span>
      </div>
      <div className="flex items-start gap-3 rounded-xl bg-card p-3.5 shadow-card">
        <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="text-sm">
          <b className="font-semibold">{t("lockedTitle")}</b>{" "}
          <span className="text-muted-foreground">{text}</span>
        </div>
      </div>
    </section>
  );
}
