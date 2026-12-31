"use client";

import { KpiStrip, KpiStripItem } from "@/components/shared/kpi-strip";
import { useScreenT } from "@/components/activities/activity-row-parts";
import type { BoardStats } from "@/lib/activities/board";
import { percent } from "@/lib/activities/format";

/**
 * The summary field, the same on every view: Actividades, Con lista, Falta
 * pasar lista (a toggle that keeps only those rows) and Asistencia media.
 */
export function ActivitiesSummary({
  stats,
  who,
  periodText,
  missingOnly,
  onToggleMissing,
}: {
  stats: BoardStats;
  who: string;
  periodText: string;
  missingOnly: boolean;
  onToggleMissing: () => void;
}) {
  const t = useScreenT();
  const seeLink = (text: string) => <span className="font-medium text-primary">{text}</span>;
  return (
    <KpiStrip aria-label={t("summaryLabel", { who, period: periodText })}>
      <KpiStripItem
        label={t("activities")}
        value={stats.total}
        subline={<span className="tabular-nums">{t("activitiesSub", { done: stats.done, upcoming: stats.upcoming })}</span>}
      />
      <KpiStripItem
        label={t("withRoll")}
        value={stats.taken}
        subline={<span className="tabular-nums">{t("withRollSub", { done: stats.done })}</span>}
      />
      {stats.missing > 0 || missingOnly ? (
        <KpiStripItem
          label={t("missing")}
          value={stats.missing}
          valueClassName="text-warning"
          pressed={missingOnly}
          onToggle={onToggleMissing}
          subline={
            missingOnly ? (
              <>
                {t("missingSubOn")} · {seeLink(t("seeAll"))}
              </>
            ) : (
              <>
                {t("missingSubOff")} · {seeLink(t("seeWhich"))}
              </>
            )
          }
        />
      ) : (
        <KpiStripItem
          label={t("missing")}
          value={0}
          subline={stats.done ? t("missingNoneAll") : t("missingNoneYet")}
        />
      )}
      <KpiStripItem
        label={t("average")}
        value={stats.average === null ? "—" : t("percent", { value: percent(stats.average) })}
        subline={
          stats.average !== null ? t("averageSub", { count: stats.averaged }) : t("averageNone")
        }
      />
    </KpiStrip>
  );
}
