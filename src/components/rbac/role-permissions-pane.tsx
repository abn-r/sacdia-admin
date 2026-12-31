"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Copy, Info, Key, Minus, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/shared/empty-state";
import { Segmented } from "@/components/shared/segmented";
import { usePermissionLabels } from "@/components/rbac/use-permission-labels";
import {
  PERMISSION_AREAS,
  groupRowsByArea,
  safeRows,
  type AreaGroup,
  type PermissionAreaId,
  type PermissionRow,
} from "@/lib/rbac/permission-areas";
import { isProtectedRole } from "@/lib/rbac/copy-role-permissions";
import type { Role } from "@/lib/rbac/types";
import { cn } from "@/lib/utils";

const CHIP =
  "inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs font-medium whitespace-nowrap";

type ChipTone = "on" | "danger" | "off" | "both" | "only-a" | "only-b";

const TONE_CLASS: Record<ChipTone, string> = {
  on: "bg-primary-soft text-primary-soft-foreground",
  danger: "bg-destructive/10 text-destructive",
  off: "border border-border text-muted-foreground",
  both: "bg-muted text-foreground",
  "only-a": "bg-primary-soft text-primary-soft-foreground",
  "only-b": "border border-dashed border-border text-muted-foreground",
};

function ActionChip({
  row,
  label,
  tone,
  icon,
}: {
  row: PermissionRow;
  label: string;
  tone: ChipTone;
  icon?: "plus" | "minus";
}) {
  return (
    <span className={cn(CHIP, TONE_CLASS[tone])} title={row.key}>
      {icon === "plus" ? <Plus className="size-3" aria-hidden /> : null}
      {icon === "minus" ? <Minus className="size-3" aria-hidden /> : null}
      <span className={cn(tone === "only-b" && "line-through")}>{label}</span>
    </span>
  );
}

function CheckChip({
  row,
  label,
  fullLabel,
  checked,
  changed,
  disabled,
  onChange,
}: {
  row: PermissionRow;
  label: string;
  fullLabel: string;
  checked: boolean;
  changed: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      title={row.key}
      className={cn(
        CHIP,
        "cursor-pointer gap-1.5",
        checked ? (row.destructive ? TONE_CLASS.danger : TONE_CLASS.on) : TONE_CLASS.off,
        changed && "ring-2 ring-primary/50",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <Checkbox
        checked={checked}
        disabled={disabled}
        aria-label={fullLabel}
        onCheckedChange={(value) => onChange(value === true)}
        className="size-3.5"
      />
      {label}
    </label>
  );
}

function AreaSection({
  id,
  title,
  summary,
  open,
  onToggle,
  extra,
  children,
}: {
  id: PermissionAreaId;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} data-area={id} className="rounded-lg border">
      <header className="flex flex-wrap items-center gap-2 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 items-center gap-1.5 rounded-sm text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ChevronRight
            className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")}
            aria-hidden
          />
          <h3 className="truncate font-semibold text-sm">{title}</h3>
        </button>
        <span className="ml-auto flex items-center gap-3">
          {extra}
          <span className="text-muted-foreground text-xs tabular-nums">{summary}</span>
        </span>
      </header>
      {open ? <ul className="divide-y border-t">{children}</ul> : null}
    </section>
  );
}

function ResourceRow({
  label,
  sensitive,
  tag,
  children,
}: {
  label: string;
  sensitive: boolean;
  tag: string;
  children: React.ReactNode;
}) {
  return (
    <li className="grid gap-2 px-3 py-2 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-start">
      <span className="flex flex-wrap items-center gap-2 text-sm">
        {label}
        {sensitive ? (
          <span className="rounded-md bg-warning/15 px-1.5 text-2xs font-medium text-warning-foreground dark:text-warning">
            {tag}
          </span>
        ) : null}
      </span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </li>
  );
}

export interface RolePermissionsPaneProps {
  role: Role;
  roles: Role[];
  rows: PermissionRow[];
  canWrite: boolean;
  editing: boolean;
  /** Working set of permission ids while editing (the saved set otherwise). */
  draft: ReadonlySet<string>;
  saved: ReadonlySet<string>;
  compareId: string;
  onCompareChange: (roleId: string) => void;
  onToggle: (permissionId: string, checked: boolean) => void;
  onToggleArea: (areaId: PermissionAreaId) => void;
  onStartEdit: () => void;
  onTake: (source: Role) => void;
  roleLabel: (roleName: string) => string;
  heldIds: (role: Role) => ReadonlySet<string>;
}

export function RolePermissionsPane({
  role,
  roles,
  rows,
  canWrite,
  editing,
  draft,
  saved,
  compareId,
  onCompareChange,
  onToggle,
  onToggleArea,
  onStartEdit,
  onTake,
  roleLabel,
  heldIds,
}: RolePermissionsPaneProps) {
  const t = useTranslations("admin.roles.perms");
  const labels = usePermissionLabels();
  const [query, setQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [diffOnly, setDiffOnly] = useState(false);
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());

  const groups = useMemo(() => groupRowsByArea(rows), [rows]);
  const protectedRole = isProtectedRole(role);
  const canEdit = canWrite && role.active && !protectedRole;
  const compareRole = !editing && compareId ? (roles.find((item) => item.role_id === compareId) ?? null) : null;
  const q = query.trim().toLowerCase();

  const matches = (row: PermissionRow) =>
    !q || labels.permission(row).toLowerCase().includes(q) || row.key.toLowerCase().includes(q);
  const visibleGroups = groups.filter((group) => !areaFilter || group.id === areaFilter);

  function toggleFold(id: string) {
    setFolded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const set = editing ? draft : saved;

  function renderRowsOf(group: AreaGroup, render: (row: PermissionRow) => React.ReactNode, keep: (row: PermissionRow) => boolean) {
    return group.resources
      .map((resource) => {
        const list = resource.rows.filter((row) => matches(row) && keep(row));
        if (list.length === 0) return null;
        const sensitive = list.some((row) => row.sensitive);
        return (
          <ResourceRow key={resource.resource} label={labels.resource(resource.resource)} sensitive={sensitive} tag={t("sensitive")}>
            {list.map((row) => (
              <span key={row.id}>{render(row)}</span>
            ))}
          </ResourceRow>
        );
      })
      .filter(Boolean);
  }

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="pl-8"
        />
      </div>
      <NativeSelect
        aria-label={t("areaFilter")}
        value={areaFilter}
        onChange={(event) => setAreaFilter(event.target.value)}
      >
        <option value="">{t("allAreas")}</option>
        {PERMISSION_AREAS.concat([{ id: "other", resources: [] }])
          .filter((area) => groups.some((group) => group.id === area.id))
          .map((area) => (
            <option key={area.id} value={area.id}>
              {labels.area(area.id)}
            </option>
          ))}
      </NativeSelect>
      {editing ? null : (
        <NativeSelect
          aria-label={t("compareAria")}
          value={compareId}
          onChange={(event) => {
            setDiffOnly(false);
            onCompareChange(event.target.value);
          }}
        >
          <option value="">{t("compareWith")}</option>
          {roles
            .filter((item) => item.role_id !== role.role_id)
            .map((item) => (
              <option key={item.role_id} value={item.role_id}>
                {roleLabel(item.role_name)}
              </option>
            ))}
        </NativeSelect>
      )}
    </div>
  );

  // ── compare ──
  if (compareRole) {
    const a = saved;
    const b = heldIds(compareRole);
    const aName = roleLabel(role.role_name);
    const bName = roleLabel(compareRole.role_name);
    const onlyA = rows.filter((row) => a.has(row.id) && !b.has(row.id)).length;
    const onlyB = rows.filter((row) => !a.has(row.id) && b.has(row.id)).length;
    const blocks = visibleGroups
      .map((group) => {
        let tallyA = 0;
        let tallyB = 0;
        const body = renderRowsOf(
          group,
          (row) => {
            const x = a.has(row.id);
            const y = b.has(row.id);
            if (x && !y) tallyA += 1;
            if (!x && y) tallyB += 1;
            const tone: ChipTone = x && y ? "both" : x ? "only-a" : "only-b";
            return (
              <ActionChip
                row={row}
                label={labels.action(row.action)}
                tone={tone}
                icon={x && !y ? "plus" : !x && y ? "minus" : undefined}
              />
            );
          },
          (row) => {
            const x = a.has(row.id);
            const y = b.has(row.id);
            if (!x && !y) return false;
            return !diffOnly || x !== y;
          },
        );
        if (body.length === 0) return null;
        const tally =
          [tallyA ? t("tallyOnly", { count: tallyA, role: aName }) : "", tallyB ? t("tallyOnly", { count: tallyB, role: bName }) : ""]
            .filter(Boolean)
            .join(" · ") || t("tallyEqual");
        return (
          <AreaSection
            key={group.id}
            id={group.id}
            title={labels.area(group.id)}
            summary={tally}
            open={!folded.has(group.id)}
            onToggle={() => toggleFold(group.id)}
          >
            {body}
          </AreaSection>
        );
      })
      .filter(Boolean);

    return (
      <div className="flex flex-col gap-3">
        {toolbar}
        <div className="flex flex-col gap-2.5 rounded-lg bg-muted/40 p-3">
          <p className="text-sm">
            {t("compareSummary", { a: aName, countA: a.size, b: bName, countB: b.size })}{" "}
            {onlyA || onlyB ? t("compareDiff", { onlyA, onlyB, a: aName, b: bName }) : t("compareSame")}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs" aria-label={t("legendLabel")}>
            <span className="flex items-center gap-1.5">
              <span className={cn(CHIP, TONE_CLASS.both)}>{t("legendSample")}</span>
              {t("legendBoth")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className={cn(CHIP, TONE_CLASS["only-a"])}>
                <Plus className="size-3" aria-hidden />
                {t("legendSample")}
              </span>
              {t("legendOnly", { role: aName })}
            </span>
            <span className="flex items-center gap-1.5">
              <span className={cn(CHIP, TONE_CLASS["only-b"])}>
                <Minus className="size-3" aria-hidden />
                <span className="line-through">{t("legendSample")}</span>
              </span>
              {t("legendOnly", { role: bName })}
            </span>
            <Segmented
              size="sm"
              className="ml-auto"
              label={t("showLabel")}
              value={diffOnly ? "diff" : "all"}
              onChange={(value) => setDiffOnly(value === "diff")}
              options={[
                { value: "all", label: t("showAll") },
                { value: "diff", label: t("showDiff") },
              ]}
            />
          </div>
          {canEdit && onlyB > 0 ? (
            <Button type="button" variant="outline" className="self-start" onClick={() => onTake(compareRole)}>
              <Copy className="size-4" aria-hidden />
              {t("take", { a: aName, count: onlyB, b: bName })}
            </Button>
          ) : null}
        </div>
        <div className="flex flex-col gap-2.5">
          {blocks.length > 0 ? blocks : <p className="text-muted-foreground text-sm">{t("noDiffInArea")}</p>}
        </div>
      </div>
    );
  }

  // ── view / edit ──
  const heldCount = (group: AreaGroup) => group.rows.filter((row) => set.has(row.id)).length;
  const blocks = visibleGroups
    .map((group) => {
      if (!editing && heldCount(group) === 0) return null;
      const body = renderRowsOf(
        group,
        (row) =>
          editing ? (
            <CheckChip
              row={row}
              label={labels.action(row.action)}
              fullLabel={labels.permission(row)}
              checked={draft.has(row.id)}
              changed={draft.has(row.id) !== saved.has(row.id)}
              disabled={!canEdit}
              onChange={(checked) => onToggle(row.id, checked)}
            />
          ) : (
            <ActionChip row={row} label={labels.action(row.action)} tone={row.destructive ? "danger" : "on"} />
          ),
        (row) => editing || set.has(row.id),
      );
      if (body.length === 0) return null;
      const allSafeOn = safeRows(group.rows).every((row) => draft.has(row.id));
      return (
        <AreaSection
          key={group.id}
          id={group.id}
          title={labels.area(group.id)}
          summary={t("areaCount", { held: heldCount(group), total: group.rows.length })}
          open={!folded.has(group.id)}
          onToggle={() => toggleFold(group.id)}
          extra={
            editing && canEdit && safeRows(group.rows).length > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onToggleArea(group.id)}
                aria-label={t(allSafeOn ? "areaNoneAria" : "areaAllAria", { area: labels.area(group.id) })}
              >
                {t(allSafeOn ? "areaNone" : "areaAll")}
              </Button>
            ) : null
          }
        >
          {body}
        </AreaSection>
      );
    })
    .filter(Boolean);

  return (
    <div className="flex flex-col gap-3">
      {toolbar}
      {editing ? (
        <p className="flex items-start gap-2 text-muted-foreground text-xs">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{t("editNote")}</span>
        </p>
      ) : null}
      <div className="flex flex-col gap-2.5">
        {blocks.length > 0 ? (
          blocks
        ) : saved.size === 0 && !editing ? (
          <EmptyState
            icon={Key}
            title={t("emptyTitle", { role: roleLabel(role.role_name) })}
            description={t("emptyDescription")}
          >
            {canEdit ? (
              <Button type="button" variant="outline" onClick={onStartEdit}>
                {t("choose")}
              </Button>
            ) : null}
          </EmptyState>
        ) : (
          <EmptyState icon={Search} variant="no-results" title={t("noMatchTitle")} description={t("noMatchDescription")}>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setQuery("");
                setAreaFilter("");
              }}
            >
              {t("clearFilters")}
            </Button>
          </EmptyState>
        )}
      </div>
    </div>
  );
}
