"use client";

import { useTranslations } from "next-intl";
import { useSidebarInsights } from "@/app/(dashboard)/dashboard/_components/sidebar/sidebar-insights-context";

/**
 * The one-line finding under a queue's title: "2 pendientes en Campo Valle Alto
 * · 1 atrasada · plazo de 14 días". `pending` undefined = still loading.
 */
export function QueueFinding({
  pending,
  late = 0,
  slaDays,
  scopeName,
}: {
  pending: number | undefined;
  late?: number;
  slaDays?: number | null;
  /** Overrides the actor's territory (e.g. the selected section). */
  scopeName?: string | null;
}) {
  const t = useTranslations("queues.kit.finding");
  const insights = useSidebarInsights();
  const where = scopeName ?? (insights.scopeIsGlobal ? null : insights.scopeName);

  if (pending === undefined) return <span>{t("loading")}</span>;

  return (
    <span>
      <b className="font-medium text-foreground">{t("pending", { count: pending })}</b>
      {where ? ` ${t("in", { where })}` : null}
      {late > 0 ? (
        <>
          {" · "}
          <span className="font-medium text-warning">{t("late", { count: late })}</span>
        </>
      ) : null}
      {slaDays ? ` · ${t("sla", { days: slaDays })}` : null}
    </span>
  );
}
