import type { ReactNode } from "react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { ArrowRight, Award, CalendarRange, ExternalLink, Info, Settings2, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import type { ConfigurationSummary } from "@/lib/configuration/summary";
import type { FieldWindowLine, InvestitureSummary } from "@/lib/configuration/summary-model";

type Translator = Awaited<ReturnType<typeof getTranslations<"admin.configuration.summary">>>;

interface Area {
  key: string;
  href: string;
  icon: LucideIcon;
  title: string;
  body: ReactNode;
  readers: string[];
}

const bold = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

function phaseText(t: Translator, line: FieldWindowLine): string {
  const phase = line.phase;
  switch (phase.kind) {
    case "before":
      return t("investiture.phase.before", { days: phase.opensIn });
    case "open":
      return phase.daysLeft === 0
        ? t("investiture.phase.openLastDay")
        : t("investiture.phase.open", { days: phase.daysLeft });
    case "after":
      return t("investiture.phase.after");
    default:
      return t("investiture.phase.unset");
  }
}

function InvestitureBody({ summary, t }: { summary: InvestitureSummary; t: Translator }) {
  if (summary.kind === "none") return <>{t("investiture.none")}</>;
  if (summary.kind === "many") return <>{t("investiture.many", { count: summary.fieldCount })}</>;
  return (
    <>
      {summary.lines.map((line) => (
        <span key={line.fieldId} className="mr-1">
          <b className="font-semibold text-foreground">{line.fieldName}:</b>{" "}
          {line.failed ? t("investiture.windowFailed") : phaseText(t, line)}
          {!line.failed && !line.configured && line.phase.kind !== "unset"
            ? ` ${t("investiture.defaultDates")}`
            : ""}
          .
        </span>
      ))}
      {summary.pastors ? (
        <>
          {" "}
          {summary.pastors.withoutPastor.length > 0 ? (
            <span className="font-medium text-warning">
              {t("investiture.withoutPastor", { count: summary.pastors.withoutPastor.length })}
            </span>
          ) : (
            t("investiture.allWithPastor")
          )}
          {summary.pastors.withoutPastor.length > 0
            ? ` (${
                summary.pastors.withoutPastor.length > 4
                  ? t("investiture.andMore", {
                      names: summary.pastors.withoutPastor.slice(0, 3).join(", "),
                      count: summary.pastors.withoutPastor.length - 3,
                    })
                  : summary.pastors.withoutPastor.join(", ")
              })`
            : ""}
          {summary.pastors.stale > 0
            ? `; ${t("investiture.stalePastors", { count: summary.pastors.stale })}`
            : ""}
          .
        </>
      ) : null}
    </>
  );
}

/**
 * «Resumen» (Configuración V2): one line per area the user can open, saying how
 * it stands today and what needs a look, each a link to its screen; then a quiet
 * line with the screens that live elsewhere.
 */
export async function ConfigurationSummaryView({ summary }: { summary: ConfigurationSummary }) {
  const [t, format] = await Promise.all([
    getTranslations("admin.configuration.summary"),
    getFormatter(),
  ]);
  const today = new Date(`${summary.today}T12:00:00`);
  const areas: Area[] = [];

  if (summary.investiture) {
    areas.push({
      key: "investiture",
      href: "/dashboard/configuration/investiture",
      icon: CalendarRange,
      title: t("investiture.title"),
      body:
        summary.investiture.status === "ok" ? (
          <InvestitureBody summary={summary.investiture.data} t={t} />
        ) : (
          t("failed")
        ),
      readers: [t("readers.clubsAsk"), t("readers.pastorsAuthorize")],
    });
  }

  if (summary.achievements) {
    const data = summary.achievements.status === "ok" ? summary.achievements.data : null;
    areas.push({
      key: "achievements",
      href: "/dashboard/configuration/achievements",
      icon: Trophy,
      title: t("achievements.title"),
      body: data
        ? t.rich("achievements.line", {
            active: data.active,
            inactive: data.inactive,
            hasTop: data.mostEarned ? "yes" : "no",
            name: data.mostEarned?.name ?? "",
            count: data.mostEarned?.count ?? 0,
            b: bold,
          })
        : t("failed"),
      readers: [t("readers.appAchievements")],
    });
  }

  if (summary.variables) {
    const data = summary.variables.status === "ok" ? summary.variables.data : null;
    areas.push({
      key: "variables",
      href: "/dashboard/configuration/variables",
      icon: Settings2,
      title: t("variables.title"),
      body: data ? (
        <>
          {t("variables.total", { count: data.total })}.{" "}
          {data.lastChange
            ? t("variables.lastChange", {
                actor: data.lastChange.actorName ?? t("variables.someone"),
                date: format.dateTime(new Date(data.lastChange.at), {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              })
            : t("variables.noChanges")}
          .
        </>
      ) : (
        t("failed")
      ),
      readers: [t("readers.cron"), t("readers.panel"), t("readers.app")],
    });
  }

  const outside = [
    summary.links.evidenceTemplates && {
      href: "/dashboard/clubs/evidence-folders/templates",
      label: t("outside.evidenceTemplates"),
    },
    summary.links.scoringCategories && {
      href: "/dashboard/settings/scoring-categories",
      label: t("outside.scoringCategories"),
    },
    summary.links.roleRequirements && {
      href: "/dashboard/role-requirements",
      label: t("outside.roleRequirements"),
    },
  ].filter((link): link is { href: string; label: string } => Boolean(link));

  if (areas.length === 0 && outside.length === 0) {
    return (
      <EmptyState icon={Award} title={t("emptyTitle")} description={t("emptyDescription")} />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-semibold text-lg tracking-tight">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">
          {t("subtitle", { date: format.dateTime(today, { day: "numeric", month: "short", year: "numeric" }) })}
        </p>
      </div>

      {areas.length > 0 ? (
        <ul className="divide-y rounded-xl border bg-card">
          {areas.map((area) => (
            <li key={area.key}>
              <Link
                href={area.href}
                className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 px-5 py-4 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <area.icon aria-hidden="true" className="mt-0.5 size-[18px] text-muted-foreground" />
                <div className="min-w-0 space-y-1">
                  <b className="block font-medium text-sm">{area.title}</b>
                  <p className="text-muted-foreground text-sm">{area.body}</p>
                  <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-muted-foreground text-xs">{t("readersLabel")}</span>
                    {area.readers.map((reader) => (
                      <span
                        key={reader}
                        className="rounded-md border bg-background px-1.5 py-0.5 text-muted-foreground text-xs"
                      >
                        {reader}
                      </span>
                    ))}
                  </span>
                </div>
                <ArrowRight
                  aria-hidden="true"
                  className="mt-0.5 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {outside.length > 0 ? (
        <p className="flex items-start gap-2 text-muted-foreground text-sm">
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {t("outside.lead")}{" "}
            {outside.map((link, index) => (
              <span key={link.href}>
                {index > 0 ? ", " : null}
                <Link href={link.href} className="inline-flex items-center gap-1 text-foreground underline underline-offset-2">
                  {link.label}
                  <ExternalLink aria-hidden="true" className="size-3" />
                </Link>
              </span>
            ))}
            .
          </span>
        </p>
      ) : null}
    </div>
  );
}
