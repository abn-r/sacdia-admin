import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatNumber } from "@/lib/format-locale";

import { HomeQueueLines } from "@/components/dashboard/home-queue-line";
import {
  BarLegend,
  StackedBar,
  SummaryField,
  type BarSegment,
  type BarTone,
} from "@/components/shared/summary-field";
import { Button } from "@/components/ui/button";
import { groupTotalsForBar, type HomeQueues } from "@/lib/dashboard/home-queues";

/** Anchor of the queue board, the target of the narrow field's foot link. */
export const HOME_BOARD_ANCHOR = "home-board";

const GROUP_TONES: readonly BarTone[] = ["ramp-1", "ramp-2", "ramp-3", "ramp-4"];

export type HomeWorkFieldVariant = "wide" | "narrow" | "pastor";

/**
 * «Por atender»: the actor's pending work. Wide (dispatch) opens the screen
 * with the longest waits and «Empezar por»; narrow (supervise) sits beside
 * the territory and points to the board; the pastor's lists his three queues.
 */
export function HomeWorkField({ queues, variant }: { queues: HomeQueues; variant: HomeWorkFieldVariant }) {
  const t = useTranslations("dashboardHub.home.work");
  const tGroups = useTranslations("dashboardHub.home.queues.groups");
  const tNames = useTranslations("dashboardHub.home.queues.names");
  const formatNumber = useFormatNumber();

  const queueCount = queues.rows.length;
  const open = queues.rows.filter((row) => row.count > 0);
  const segments: BarSegment[] = groupTotalsForBar(queues).map((group, index) => ({
    key: group.id,
    label: tGroups(group.id),
    value: group.total,
    tone: GROUP_TONES[index % GROUP_TONES.length],
  }));
  const bar =
    queues.total > 0 ? (
      <StackedBar
        segments={segments}
        ariaLabel={t("barLabel", {
          groups: segments.map((segment) => `${segment.label} ${formatNumber(segment.value)}`).join(", "),
        })}
      />
    ) : undefined;
  const legend =
    queues.total > 0 ? (
      <BarLegend
        items={segments.map((segment) => ({ ...segment, value: formatNumber(segment.value) }))}
      />
    ) : undefined;
  const lead =
    queueCount === 0
      ? undefined
      : {
          value: formatNumber(queues.total),
          text:
            queues.total > 0
              ? t("lead", { count: queues.total, open: open.length, queues: queueCount })
              : t("leadEmpty", { queues: queueCount }),
        };
  const startButton = queues.first ? (
    <Button asChild className="min-h-10 w-full whitespace-normal sm:w-auto">
      <Link href={queues.first.href}>
        {t("start", { queue: tNames(queues.first.nameKey) })}
        <ArrowRight aria-hidden />
      </Link>
    </Button>
  ) : null;
  const none = queueCount === 0 ? <p className="text-sm text-muted-foreground">{t("none")}</p> : null;

  if (variant === "pastor") {
    return (
      <SummaryField
        title={t("title")}
        meta={t("meta")}
        lead={lead}
        bar={bar}
        legend={legend}
        aside={queueCount > 0 ? { title: t("pastorAsideTitle"), children: <HomeQueueLines rows={queues.rows} /> } : undefined}
        foot={
          <>
            <span>{t("pastorFoot")}</span>
            {startButton}
          </>
        }
      >
        {none}
      </SummaryField>
    );
  }

  if (variant === "wide") {
    return (
      <SummaryField
        variant="wide"
        stretch
        title={t("title")}
        meta={t("meta")}
        lead={lead}
        bar={bar}
        legend={legend}
        lines={
          queueCount === 0
            ? undefined
            : open.length > 0
              ? { title: t("linesTitle"), children: <HomeQueueLines rows={open.slice(0, 4)} /> }
              : {
                  title: t("clearTitle"),
                  children: <p className="text-sm text-muted-foreground">{t("clearText")}</p>,
                }
        }
        foot={
          <>
            <span>{t("foot")}</span>
            {startButton}
          </>
        }
      >
        {none}
      </SummaryField>
    );
  }

  return (
    <SummaryField
      variant="narrow"
      stretch
      title={t("title")}
      meta={queues.lateCount > 0 ? t("lateMeta", { count: queues.lateCount }) : undefined}
      lead={lead}
      bar={bar}
      legend={legend}
      foot={
        queueCount > 0 ? (
          <a
            href={`#${HOME_BOARD_ANCHOR}`}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {t("seeAll", { count: queueCount })}
            <ArrowDown className="size-4" aria-hidden />
          </a>
        ) : undefined
      }
    >
      {none}
      {queueCount > 0 && open.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">{t("narrowLinesTitle")}</h3>
          <HomeQueueLines rows={open.slice(0, 3)} />
        </div>
      ) : null}
      {queueCount > 0 && open.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("narrowClear")}</p>
      ) : null}
    </SummaryField>
  );
}
