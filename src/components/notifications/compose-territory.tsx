"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getNotificationDestinations,
  type NotificationDestinationLevel,
  type NotificationDestinations,
} from "@/lib/api/notifications";
import type { TerritoryStep } from "@/lib/notifications/compose";

const ALL = "__all";

type Level = { data: NotificationDestinations; chosen: number | null };

/**
 * «Territorio → … → Club» as cascading selects (contract §5.3), read from
 * `/admin/notifications/destinations` one node at a time, plus «Sección»
 * (club types present below the chosen node).
 */
export function ComposeTerritory({
  anchor,
  initialPath,
  clubTypeId,
  onChange,
  onClubTypeChange,
  invalid,
  errorId,
}: {
  anchor: NotificationDestinations;
  /** «Duplicar como nueva»: the node of the original send. */
  initialPath: ReadonlyArray<{ level: NotificationDestinationLevel; id: number }>;
  clubTypeId: number | null;
  onChange: (steps: TerritoryStep[]) => void;
  onClubTypeChange: (id: number | null) => void;
  invalid: boolean;
  errorId: string;
}) {
  const t = useTranslations("notifications.compose");
  const [levels, setLevels] = useState<Level[]>([{ data: anchor, chosen: null }]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const report = useCallback(
    (next: Level[]) => {
      const steps: TerritoryStep[] = [
        { level: anchor.node.level, id: anchor.node.id, name: anchor.node.name },
      ];
      for (const level of next) {
        if (level.chosen === null) break;
        const child = level.data.children.find((c) => c.id === level.chosen);
        if (!child) break;
        steps.push({ level: child.level, id: child.id, name: child.name });
      }
      onChange(steps);
    },
    [anchor, onChange],
  );

  const choose = useCallback(
    async (index: number, childId: number | null, base?: Level[]): Promise<Level[]> => {
      const current = (base ?? levels).slice(0, index + 1);
      const row = current[index];
      if (!row) return current;
      current[index] = { ...row, chosen: childId };
      setLevels(current);
      setFailed(false);
      report(current);
      const child = childId === null ? null : row.data.children.find((c) => c.id === childId);
      if (!child) return current;
      const id = ++request.current;
      setLoading(true);
      try {
        const data = await getNotificationDestinations({ level: child.level, id: child.id });
        if (id !== request.current) return current;
        const next = [...current, { data, chosen: null }];
        setLevels(next);
        return next;
      } catch {
        if (id === request.current) setFailed(true);
        return current;
      } finally {
        if (id === request.current) setLoading(false);
      }
    },
    [levels, report],
  );

  // «Duplicar como nueva»: walk the original node from the anchor down.
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current) return;
    prefilled.current = true;
    const anchorIds = new Set(anchor.children.map((c) => `${c.level}:${c.id}`));
    const start = initialPath.findIndex((step) => anchorIds.has(`${step.level}:${step.id}`));
    if (start < 0) {
      report([{ data: anchor, chosen: null }]);
      return;
    }
    void (async () => {
      let base: Level[] = [{ data: anchor, chosen: null }];
      for (let i = start, index = 0; i < initialPath.length; i += 1, index += 1) {
        const step = initialPath[i]!;
        const row = base[index];
        if (!row || !row.data.children.some((c) => c.id === step.id && c.level === step.level)) break;
        base = await choose(index, step.id, base);
      }
    })();
  }, [anchor, choose, initialPath, report]);

  const deepest = levels[levels.length - 1]!.data;
  const clubTypes = deepest.club_types;

  // A club type that is not below the chosen node no longer applies.
  useEffect(() => {
    if (!loading && clubTypeId !== null && !clubTypes.some((type) => type.id === clubTypeId)) {
      onClubTypeChange(null);
    }
  }, [clubTypeId, clubTypes, loading, onClubTypeChange]);

  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-busy={loading}>
      {levels.map((level, index) => {
        const { node, children } = level.data;
        if (node.level === "club" || children.length === 0) return null;
        const childLevel = children[0]!.level;
        const id = `compose-territory-${index}`;
        const isSystem = node.level === "system";
        return (
          <div key={`${node.level}-${node.id ?? "root"}`} className="flex flex-col gap-1.5">
            <Label htmlFor={id}>{index === 0 ? t("territory") : t(`territoryLevel.${childLevel}`)}</Label>
            <Select
              value={level.chosen !== null ? String(level.chosen) : isSystem ? undefined : ALL}
              onValueChange={(value) => void choose(index, value === ALL ? null : Number(value))}
            >
              <SelectTrigger
                id={id}
                className="w-full"
                aria-invalid={index === 0 && invalid ? true : undefined}
                aria-describedby={index === 0 && invalid ? errorId : undefined}
              >
                <SelectValue placeholder={t("territoryPick", { level: t(`territoryLevel.${childLevel}`) })} />
              </SelectTrigger>
              <SelectContent>
                {isSystem ? null : <SelectItem value={ALL}>{t("territoryAll", { name: node.name })}</SelectItem>}
                {children.map((child) => (
                  <SelectItem key={`${child.level}-${child.id}`} value={String(child.id)}>
                    {child.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );
      })}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="compose-club-type">{t("section")}</Label>
        <Select
          value={clubTypeId !== null && clubTypes.some((type) => type.id === clubTypeId) ? String(clubTypeId) : ALL}
          onValueChange={(value) => onClubTypeChange(value === ALL ? null : Number(value))}
        >
          <SelectTrigger id="compose-club-type" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("sectionAll")}</SelectItem>
            {clubTypes.map((type) => (
              <SelectItem key={type.id} value={String(type.id)}>
                {type.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {failed ? (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {t("territoryError")}
        </p>
      ) : null}
    </div>
  );
}
