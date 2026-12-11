import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { StackedBar, type BarSegment } from "@/components/shared/summary-field";
import { Button } from "@/components/ui/button";

export type HomeProgressFigures = {
  /** Evaluated sections with any recognition. */
  recognized: number;
  /** Evaluated sections below every tier. */
  none: number;
  /** Sections without an evaluated folder. */
  noFolder: number;
  /** Sections of the club type in the scope. */
  total: number;
};

export type HomeProgressBandProps = {
  yearLabel: string;
  clubTypeName: string;
  href: string;
  figures: HomeProgressFigures | null;
};

/**
 * Quiet band «Progreso anual {año}»: how many sections of the first club type
 * earned a recognition, with a link to Progreso anual. `figures: null` means
 * its own read failed; the rest of Inicio is unaffected.
 */
export function HomeProgressBand({ yearLabel, clubTypeName, href, figures }: HomeProgressBandProps) {
  const t = useTranslations("dashboardHub.home.band");
  const segments: BarSegment[] = figures
    ? [
        { key: "recognized", label: "recognized", value: figures.recognized, tone: "ramp-2" },
        { key: "none", label: "none", value: figures.none, tone: "none" },
      ]
    : [];

  // One tinted row at lg and up: label, figures, the bar in the free space, the button at the right.
  return (
    <section
      aria-labelledby="home-band-heading"
      className="flex flex-col gap-3 rounded-2xl bg-primary-soft px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:gap-6"
    >
      <h2
        id="home-band-heading"
        className="shrink-0 text-sm font-semibold tracking-tight text-muted-foreground"
      >
        {t("title", { year: yearLabel })}
      </h2>
      {figures ? (
        <>
          <p className="text-sm text-muted-foreground lg:shrink-0">
            <span className="font-semibold text-foreground tabular-nums">
              {t("recognized", { recognized: figures.recognized, total: figures.total })}
            </span>{" "}
            {t("recognizedText", { type: clubTypeName })}
            {figures.noFolder > 0 ? <> · {t("noFolder", { count: figures.noFolder })}</> : null}
          </p>
          <StackedBar
            className="min-w-0 lg:min-w-24 lg:flex-1"
            segments={segments}
            total={figures.total}
            ariaLabel={t("barLabel", {
              recognized: figures.recognized,
              none: figures.none,
              noFolder: figures.noFolder,
            })}
          />
        </>
      ) : (
        <p role="status" className="text-sm text-muted-foreground lg:flex-1">
          {t("error")}
        </p>
      )}
      <Button asChild variant="outline" className="min-h-10 w-full shrink-0 bg-background lg:w-auto">
        <Link href={href}>
          {t("open")}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </section>
  );
}
