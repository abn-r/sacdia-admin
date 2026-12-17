"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { yearOf } from "@/components/institutional-certificate-requests/institutional-request-model";
import { useFormatDate } from "@/lib/format-locale";
import { cn } from "@/lib/utils";
import type { InstitutionalCertificateRequestDetail } from "@/lib/api/institutional-certificate-requests";

type CheckTone = "ok" | "bad" | "info";
type Check = { id: string; tone: CheckTone; label: string; sub: string };

const TONE_ICON = { ok: CheckCircle2, bad: AlertTriangle, info: Info } as const;
const TONE_CLASS: Record<CheckTone, string> = {
  ok: "text-success",
  bad: "text-warning",
  info: "text-info",
};

/**
 * "Lo que SACDIA ya revisó": birthday, age against the class minimum, the
 * ecclesiastical year and the person's Guía Mayor record. The same gates run
 * when the request is validated; the Guía Mayor line only informs.
 */
export function InstitutionalRequestChecks({ request }: { request: InstitutionalCertificateRequestDetail }) {
  const t = useTranslations("institutional_certificate_requests.detail.checks");
  const formatDate = useFormatDate();

  const checks: Check[] = [];

  const birthday = request.applicant?.birthday ?? null;
  checks.push(
    birthday
      ? { id: "birthday", tone: "ok", label: t("birthdayOk", { date: formatDate(birthday) }), sub: t("birthdayOkSub") }
      : { id: "birthday", tone: "bad", label: t("birthdayMissing"), sub: t("birthdayMissingSub") },
  );

  const age = request.age_at_year_start;
  const min = request.minimum_age;
  const yearLabel = yearOf(request.year?.start_date);
  if (age === null || age === undefined || yearLabel === null) {
    checks.push({ id: "age", tone: "bad", label: t("ageUnknown"), sub: t("ageUnknownSub") });
  } else if (min === null || min === undefined) {
    checks.push({ id: "age", tone: "bad", label: t("ageNoMin", { age, year: yearLabel }), sub: t("ageNoMinSub") });
  } else {
    checks.push({
      id: "age",
      tone: age >= min ? "ok" : "bad",
      label: t("ageOk", { age, year: yearLabel }),
      sub: t("ageSub", { min }),
    });
  }

  checks.push(
    request.year
      ? { id: "year", tone: "ok", label: t("yearOk", { name: request.year.name }), sub: t("yearOkSub") }
      : { id: "year", tone: "bad", label: t("yearMissing"), sub: t("yearMissingSub") },
  );

  const investitureYear = request.guide_major?.investiture_year ?? null;
  checks.push(
    investitureYear !== null
      ? { id: "gm", tone: "ok", label: t("gmOk", { year: investitureYear }), sub: t("gmOkSub") }
      : { id: "gm", tone: "info", label: t("gmNone"), sub: t("gmNoneSub") },
  );

  return (
    <section aria-labelledby="gm-checks" className="rounded-xl bg-card p-4 shadow-card">
      <h2 id="gm-checks" className="font-semibold text-sm tracking-tight">
        {t("title")}
      </h2>
      <ul className="mt-2 flex flex-col gap-2.5">
        {checks.map((check) => {
          const Icon = TONE_ICON[check.tone];
          return (
            <li key={check.id} data-tone={check.tone} className="flex items-start gap-2.5 text-sm">
              <Icon className={cn("mt-0.5 size-4 shrink-0", TONE_CLASS[check.tone])} aria-hidden="true" />
              <div className="min-w-0">
                {check.label}
                <p className="text-muted-foreground text-xs">{check.sub}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
