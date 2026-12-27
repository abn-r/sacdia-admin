import Link from "next/link";
import { ClipboardCheck, FileText, FolderOpen, Inbox, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatNumber } from "@/lib/format-locale";

import { HomeQueueAge } from "@/components/dashboard/home-queue-line";
import { HOME_BOARD_ANCHOR } from "@/components/dashboard/home-work-field";
import { HomeCard } from "@/components/dashboard/home-card";
import type { HomeQueueGroupId, HomeQueueRow, HomeQueues } from "@/lib/dashboard/home-queues";
import { cn } from "@/lib/utils";

const PART_KEYS = [
  "honors",
  "evidence",
  "instructor_proposals",
  "certification_requirements",
  "certification_final",
] as const;
type PartKey = (typeof PART_KEYS)[number];

function isPartKey(key: string): key is PartKey {
  return (PART_KEYS as readonly string[]).includes(key);
}

const GROUP_ICON: Record<HomeQueueGroupId, LucideIcon> = {
  requests: Inbox,
  validations: ClipboardCheck,
  certificates: FileText,
  folders: FolderOpen,
};

/**
 * Every queue the actor can open, grouped by kind of work. The group holding
 * the most urgent queue comes first and, inside each group, the most urgent
 * queue is on top, so the top-left row is the one «Empezar por» opens.
 * `compact` (supervise) drops the parts line.
 */
export function HomeQueueBoard({ queues, compact = false }: { queues: HomeQueues; compact?: boolean }) {
  const t = useTranslations("dashboardHub.home.board");
  const tGroups = useTranslations("dashboardHub.home.queues.groups");
  const formatNumber = useFormatNumber();
  const empty = queues.rows.filter((row) => row.count === 0).length;
  const meta =
    queues.total > 0
      ? [t("meta", { count: queues.total }), empty > 0 ? t("metaEmpty", { count: empty }) : null]
          .filter(Boolean)
          .join(" · ")
      : t("allEmpty");

  return (
    <HomeCard id={HOME_BOARD_ANCHOR} title={compact ? t("compactTitle") : t("title")} meta={meta}>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        {queues.groups.map((group) => {
          const Icon = GROUP_ICON[group.id];
          return (
            <section key={group.id} aria-label={tGroups(group.id)} className="min-w-0 space-y-1">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Icon className="size-4 text-muted-foreground" aria-hidden />
                {tGroups(group.id)}
                <span
                  className={cn(
                    "ml-auto tabular-nums",
                    group.total > 0 ? "font-semibold text-foreground" : "font-normal text-muted-foreground",
                  )}
                >
                  {formatNumber(group.total)}
                </span>
              </h3>
              <ul className="divide-y divide-border">
                {group.rows.map((row) => (
                  <li key={row.id}>
                    <HomeBoardRow row={row} compact={compact} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </HomeCard>
  );
}

function HomeBoardRow({ row, compact }: { row: HomeQueueRow; compact: boolean }) {
  const tNames = useTranslations("dashboardHub.home.queues.names");
  const tParts = useTranslations("dashboardHub.home.queues.parts");
  const formatNumber = useFormatNumber();
  const Icon = row.icon;
  const parts =
    compact || row.count === 0
      ? ""
      : row.parts
          .flatMap((part) => (part.count > 0 && isPartKey(part.key) ? [tParts(part.key, { count: part.count })] : []))
          .join(" · ");
  const zero = row.count === 0;

  return (
    <Link
      href={row.href}
      className="group flex min-h-11 items-start gap-3 rounded-md py-2.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {Icon ? (
        <Icon className={cn("mt-0.5 size-4 shrink-0", zero ? "text-muted-foreground/70" : "text-muted-foreground")} aria-hidden />
      ) : null}
      <span className="min-w-0 flex-1 space-y-1">
        <span
          className={cn(
            "block text-sm font-medium group-hover:underline",
            zero ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {tNames(row.nameKey)}
        </span>
        {parts ? <span className="block text-xs text-muted-foreground">{parts}</span> : null}
        {!zero && row.timing.kind === "age" ? (
          <span className="block">
            <HomeQueueAge row={row} />
          </span>
        ) : null}
      </span>
      <span
        className={cn(
          "shrink-0 pt-0.5 text-sm tabular-nums",
          zero ? "text-muted-foreground" : "font-semibold text-foreground",
        )}
      >
        {formatNumber(row.count)}
      </span>
    </Link>
  );
}
