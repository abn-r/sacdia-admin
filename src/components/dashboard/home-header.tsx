import Link from "next/link";
import { ArrowLeft, Building2, Clock, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";

import { PageHeader, type PageHeaderBreadcrumb } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export type HomeHeaderProps = {
  /** Scope named in the context line; omitted when the account has none. */
  scopeName?: string;
  /** Pastor: building icon (his district), everyone else a pin. */
  scopeKind?: "territory" | "district";
  /** «2026», from the ecclesiastical year. */
  yearLabel?: string;
  /** Reports line: «noviembre de 2026», `null` before the first closed month, omitted for the pastor. */
  reportsLabel?: string | null;
  computedLabel?: string;
  cached?: boolean;
  /** Path of a drilled-down scope; the last crumb is the current one. */
  breadcrumbs?: PageHeaderBreadcrumb[];
  /** Back to the actor's own scope, only when drilled down. */
  backHref?: string;
};

/** «Inicio» with its context line: scope, year, reports month, when it was calculated. */
export function HomeHeader({
  scopeName,
  scopeKind = "territory",
  yearLabel,
  reportsLabel,
  computedLabel,
  cached = false,
  breadcrumbs,
  backHref,
}: HomeHeaderProps) {
  const t = useTranslations("dashboardHub.home");
  const ScopeIcon = scopeKind === "district" ? Building2 : MapPin;
  const items: { key: string; node: React.ReactNode }[] = [];
  if (scopeName) {
    items.push({
      key: "scope",
      node: (
        <span className="inline-flex items-center gap-1.5">
          <ScopeIcon className="size-3.5" aria-hidden />
          <span className="font-medium text-foreground">{scopeName}</span>
        </span>
      ),
    });
  }
  if (yearLabel) items.push({ key: "year", node: t("context.year", { year: yearLabel }) });
  if (reportsLabel !== undefined) {
    items.push({
      key: "reports",
      node: reportsLabel === null ? t("context.noReports") : t("context.reports", { month: reportsLabel }),
    });
  }
  if (computedLabel) {
    items.push({
      key: "computed",
      node: (
        <span className="inline-flex items-center gap-1.5" title={cached ? t("context.cached") : undefined}>
          <Clock className="size-3.5" aria-hidden />
          {t("context.computed", { date: computedLabel })}
        </span>
      ),
    });
  }

  return (
    <PageHeader
      title={t("title")}
      breadcrumbs={breadcrumbs}
      description={
        items.length > 0 ? (
          <span
            aria-label={t("context.label")}
            role="group"
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground"
          >
            {/* Spaced by the gap, no separators: a wrapped line never starts with a dot. */}
            {items.map((item) => (
              <span key={item.key} className="inline-flex items-center">
                {item.node}
              </span>
            ))}
          </span>
        ) : undefined
      }
      actions={
        backHref ? (
          <Button asChild variant="outline" size="sm" className="min-h-10 sm:min-h-8">
            <Link href={backHref}>
              <ArrowLeft aria-hidden />
              {t("context.backToMyScope")}
            </Link>
          </Button>
        ) : undefined
      }
    />
  );
}
