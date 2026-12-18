"use client";

import { ErrorState } from "@/components/shared/error-state";
import type { HealthDetails, JobCounts } from "@/lib/api/analytics";
import type { Block } from "@/lib/system/system-model";
import { PanelHeader } from "./attention-panel";
import { useSystemText } from "./system-text";

const ROW = "flex min-h-11 items-center justify-between gap-3 px-4 py-2";

export function QueuesPanel({
  queues,
  onOpenQueue,
}: {
  queues: Block<JobCounts[]>;
  onOpenQueue: (queue: string) => void;
}) {
  const { t, queueLabel, number } = useSystemText();
  return (
    <section aria-labelledby="sys-queues" className="rounded-xl border bg-card">
      <PanelHeader id="sys-queues" title={t("queues.title")} count={queues.ok ? queues.data.length : undefined} />
      {queues.ok ? (
        <ul className="divide-y border-t">
          {queues.data.map((q) => {
            const label = queueLabel(q.name);
            return (
              <li key={q.name} className={ROW} data-queue={q.name}>
                <span className="min-w-0">
                  <b className="block font-medium text-sm">{label}</b>
                  <small className="block text-muted-foreground text-xs leading-4 tabular-nums">
                    {t("queues.counts", { waiting: number(q.waiting), active: q.active })}
                    {q.delayed > 0 ? ` · ${t("queues.delayed", { delayed: q.delayed })}` : ""}
                  </small>
                </span>
                {q.failed > 0 ? (
                  <button
                    type="button"
                    aria-label={`${t("queues.openFailed", { queue: label })}: ${t("queues.failedState", { count: q.failed })}`}
                    className="shrink-0 rounded-sm font-medium text-destructive text-sm tabular-nums underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    onClick={() => onOpenQueue(q.name)}
                  >
                    {t("queues.failedState", { count: q.failed })}
                  </button>
                ) : q.active > 0 ? (
                  <span className="shrink-0 text-sm tabular-nums">{t("queues.activeState", { count: q.active })}</span>
                ) : q.waiting > 0 ? (
                  <span className="shrink-0 text-sm tabular-nums">{t("queues.waitingState", { count: q.waiting })}</span>
                ) : (
                  <span className="shrink-0 text-muted-foreground text-sm">{t("queues.calm")}</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="px-4 pb-3">
          <ErrorState
            variant="inline"
            kind={queues.error.kind}
            title={`${t("blocks.queues")} ${t("blocks.hint")}`}
            retry
          />
        </div>
      )}
    </section>
  );
}

type ServiceRow = { key: "database" | "cache" | "fcm" | "sentry"; ok: boolean; line: string };

function serviceRows(h: HealthDetails, t: ReturnType<typeof useSystemText>["t"]): ServiceRow[] {
  const d = h.dependencies;
  return [
    { key: "database", ok: d.database.ok, line: d.database.ok ? t("health.lineOk") : t("health.lineDown") },
    { key: "cache", ok: d.cache.ok, line: d.cache.ok ? t("health.lineOk") : t("health.lineDown") },
    {
      key: "fcm",
      ok: d.fcm.configured && d.fcm.initialized,
      line: !d.fcm.configured
        ? t("health.lineNotConfigured")
        : d.fcm.initialized
          ? t("health.lineConfigured")
          : t("health.lineNotStarted"),
    },
    {
      key: "sentry",
      ok: d.sentry.configured,
      line: d.sentry.configured ? t("health.lineConfigured") : t("health.lineNotConfigured"),
    },
  ];
}

export function ServicesPanel({ health }: { health: Block<HealthDetails> }) {
  const { t, uptime } = useSystemText();
  return (
    <section aria-labelledby="sys-services" className="rounded-xl border bg-card">
      <PanelHeader
        id="sys-services"
        title={t("health.title")}
        aside={health.ok ? t("health.up", { duration: uptime(health.data.uptime) }) : undefined}
      />
      {health.ok ? (
        <ul className="divide-y border-t">
          {serviceRows(health.data, t).map((row) => (
            <li key={row.key} className={ROW} data-service={row.key}>
              <span className="min-w-0">
                <b className="block font-medium text-sm">{t(`health.${row.key}`)}</b>
                <small className="block text-muted-foreground text-xs leading-4">{row.line}</small>
              </span>
              {row.ok ? (
                <span className="shrink-0 text-muted-foreground text-sm">{t("health.ok")}</span>
              ) : (
                <span className="shrink-0 font-medium text-destructive text-sm">{t("health.bad")}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-4 pb-3">
          <ErrorState variant="inline" kind={health.error.kind} title={t("health.error")} retry />
        </div>
      )}
    </section>
  );
}
