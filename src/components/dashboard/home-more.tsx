import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatNumber } from "@/lib/format-locale";

import { ClassEnrollmentsChart } from "@/components/dashboard/class-enrollments-chart";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { DashboardMetrics } from "@/lib/api/operations-dashboard";
import { groupClassesByClubType } from "@/lib/dashboard/operations-home";

/**
 * «Personas y formación»: secondary figures, last and collapsed. The summary
 * line says what is inside; the trigger is a real button with `aria-expanded`.
 */
export function HomeMore({ summary }: { summary: DashboardMetrics }) {
  const t = useTranslations("dashboardHub.home.more");
  const formatNumber = useFormatNumber();
  const classes = groupClassesByClubType(summary.classes.by_class);
  const figures = [
    { key: "people", label: t("people"), value: summary.people.institutionally_active },
    { key: "enrollments", label: t("enrollments"), value: summary.classes.total_enrollments },
    { key: "activities", label: t("activities"), value: summary.activities.registered },
    { key: "honors", label: t("honors"), value: summary.honors.approved },
  ];

  return (
    <Collapsible className="rounded-2xl border bg-card">
      <CollapsibleTrigger className="group flex min-h-12 w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl px-5 py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-6">
        <span className="text-base font-semibold tracking-tight text-foreground">{t("title")}</span>
        <span className="flex-1 text-sm text-muted-foreground tabular-nums">
          {t("summary", {
            people: summary.people.institutionally_active,
            enrollments: summary.classes.total_enrollments,
            activities: summary.activities.registered,
          })}
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-5 px-5 pb-5 sm:px-6 sm:pb-6">
        <ul aria-label={t("figuresLabel")} className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          {figures.map((figure) => (
            <li key={figure.key}>
              {figure.label}{" "}
              <span className="font-semibold text-foreground tabular-nums">
                {figure.value === null ? "—" : formatNumber(figure.value)}
              </span>
            </li>
          ))}
        </ul>
        <ClassEnrollmentsChart
          headingId="home-classes-heading"
          title={t("classesTitle")}
          chartLabel={t("chartLabel")}
          summary={t("chartSummary", {
            enrollments: summary.classes.total_enrollments,
            people: summary.classes.distinct_people,
            classes: classes.reduce((sum, group) => sum + group.items.length, 0),
          })}
          legendLabel={t("legendLabel")}
          emptyLabel={t("classesEmpty")}
          groups={classes}
          formatCount={(value) => formatNumber(value)}
        />
      </CollapsibleContent>
    </Collapsible>
  );
}
