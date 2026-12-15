import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Inbox, Lock, Settings2 } from "lucide-react";

import { PageHeader, type PageHeaderBreadcrumb } from "@/components/shared/page-header";
import type { CertificationVersionSummary } from "@/lib/certifications/program";

export const CATALOG_HREF = "/dashboard/catalogs/certifications";

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground tabular-nums">{chunks}</b>;

/** «12 a 24 meses» (or one bound, or nothing) from the published version. */
export function useDurationText() {
  const t = useTranslations("evaluation.certYear.certifications.facts");
  return (version: CertificationVersionSummary | null): string | null => {
    if (!version) return null;
    const { min_duration_months: min, max_duration_months: max } = version;
    if (min && max) return min === max ? t("durationExact", { months: min }) : t("durationRange", { min, max });
    if (min) return t("durationMin", { months: min });
    if (max) return t("durationMax", { months: max });
    return null;
  };
}

/**
 * Header of a certification (mockup `M.head` + `M.certFacts` + `M.certLinks`):
 * name, «Versión N vigente», duration, «N módulos · N requisitos», the active
 * enrollees, and the links the viewer has (queue, catalog).
 */
export function CertificationHeader({
  name,
  version,
  modulesCount,
  requirementsCount,
  active,
  queue,
  canConfigure,
  actions,
  breadcrumbs,
}: {
  name: string;
  version: CertificationVersionSummary | null;
  modulesCount: number;
  requirementsCount: number;
  /** Active enrollees and where; hidden while they load or fail. */
  active?: { count: number; where: string } | null;
  /** «Ir a la bandeja», for who opens the review queue; `count` once known. */
  queue?: { count: number | null } | null;
  canConfigure: boolean;
  actions?: ReactNode;
  breadcrumbs?: PageHeaderBreadcrumb[];
}) {
  const t = useTranslations("evaluation.certYear.certifications");
  const duration = useDurationText()(version);

  return (
    <header className="space-y-3">
      {breadcrumbs && breadcrumbs.length > 0 ? <PageHeader breadcrumbs={breadcrumbs} /> : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <h1 className="font-semibold text-2xl text-foreground tracking-tight">{name}</h1>
          <p className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-muted-foreground text-sm" data-testid="cert-facts">
            <span>{version ? t.rich("facts.version", { number: version.version_number, b }) : t("facts.noVersion")}</span>
            {duration ? <span className="font-semibold text-foreground">{duration}</span> : null}
            <span>{t.rich("facts.structure", { modules: modulesCount, requirements: requirementsCount, b })}</span>
            {active ? <span>{t.rich("facts.active", { count: active.count, where: active.where, b })}</span> : null}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {queue ? (
              <Link
                href="/dashboard/certifications/reviews"
                className="inline-flex min-h-10 items-center gap-1.5 text-primary underline-offset-4 hover:underline sm:min-h-6"
              >
                <Inbox aria-hidden className="size-3.5" />
                {t("links.toQueue")}
                {queue.count ? (
                  <span className="text-muted-foreground"> · {t("links.toQueueCount", { count: queue.count })}</span>
                ) : null}
              </Link>
            ) : null}
            {canConfigure ? (
              <Link
                href={CATALOG_HREF}
                className="inline-flex min-h-10 items-center gap-1.5 text-primary underline-offset-4 hover:underline sm:min-h-6"
              >
                <Settings2 aria-hidden className="size-3.5" />
                {t("links.configure")}
              </Link>
            ) : (
              <span className="inline-flex items-start gap-1.5 text-muted-foreground text-xs" data-testid="cert-no-configure">
                <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                {t("links.noConfigure")}
              </span>
            )}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div> : null}
      </div>
    </header>
  );
}
