"use client";

import { useTranslations } from "next-intl";
import { InlineNotice } from "@/components/shared/inline-notice";
import {
  BarLegend,
  StackedBar,
  SummaryField,
  SummaryFieldList,
  SummaryFieldListItem,
} from "@/components/shared/summary-field";
import type { NotificationDestKind, NotificationSendsSummary } from "@/lib/api/notifications";
import { useNumber } from "./notification-bits";

const DEST_ORDER: readonly NotificationDestKind[] = ["user", "territory_role", "all", "club_section"];

/**
 * «Últimos 30 días» (mockup `v2.js:200-223`): people reached by manual sends,
 * the read / unread / queued bar and the people per destination type.
 */
export function SendsSummary({
  summary,
  place,
}: {
  summary: NotificationSendsSummary | null;
  /** Viewer's territory, for the meta line. */
  place: string;
}) {
  const t = useTranslations("notifications.summary");
  const td = useTranslations("notifications.dest.kind");
  const { n, pct } = useNumber();

  if (!summary) {
    return <InlineNotice tone="warning">{t("error")}</InlineNotice>;
  }

  const meta = t("meta", { place });
  if (summary.sends === 0) {
    return (
      <SummaryField
        variant="single"
        title={t("title")}
        meta={meta}
        lead={{ value: n(0), text: t("noneLead") }}
      >
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      </SummaryField>
    );
  }

  const byKind = new Map(summary.by_dest.map((row) => [row.kind, row]));

  return (
    <SummaryField
      title={t("title")}
      meta={meta}
      lead={{ value: n(summary.people), text: t("lead", { count: summary.people }) }}
      bar={
        <StackedBar
          ariaLabel={t("barLabel", {
            read: n(summary.read),
            unread: n(summary.unread),
            queued: n(summary.queued),
          })}
          segments={[
            { key: "read", label: t("read"), value: summary.read, tone: "ramp-1" },
            { key: "unread", label: t("unread"), value: summary.unread, tone: "track" },
            { key: "queued", label: t("queued"), value: summary.queued, tone: "ramp-3" },
          ]}
        />
      }
      legend={
        <BarLegend
          items={[
            { key: "read", label: t("read"), value: `${n(summary.read)} (${pct(summary.read, summary.people)})`, tone: "ramp-1" },
            { key: "unread", label: t("unread"), value: n(summary.unread), tone: "track" },
            ...(summary.queued > 0
              ? [{ key: "queued", label: t("queued"), value: n(summary.queued), tone: "ramp-3" as const }]
              : []),
          ]}
        />
      }
      aside={{
        title: t("asideTitle"),
        children: (
          <>
            <SummaryFieldList>
              {DEST_ORDER.filter((kind) => kind !== "club_section" || byKind.has(kind)).map((kind) => (
                <SummaryFieldListItem
                  key={kind}
                  label={td(kind)}
                  value={t("asideValue", { count: byKind.get(kind)?.people ?? 0 })}
                />
              ))}
            </SummaryFieldList>
            {/* These are recipients of past sends, not how many people each group has. */}
            <p className="mt-2 text-xs text-muted-foreground">{t("asideNote")}</p>
          </>
        ),
      }}
      foot={
        <span>
          {t("finding", {
            sends: summary.sends,
            people: summary.people,
            pct: pct(summary.read, summary.people),
          })}
        </span>
      }
    />
  );
}
