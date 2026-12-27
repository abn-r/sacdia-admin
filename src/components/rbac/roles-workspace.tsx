"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Building2, Copy, Pencil, Search, ShieldCheck, Lock, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/shared/empty-state";
import { Segmented } from "@/components/shared/segmented";
import { RoleCopyDialog } from "@/components/rbac/role-copy-dialog";
import { RoleDeactivateDialog } from "@/components/rbac/role-deactivate-dialog";
import { RoleHistoryPane } from "@/components/rbac/role-history-pane";
import { RoleHoldersPane } from "@/components/rbac/role-holders-pane";
import { RolePermissionsPane } from "@/components/rbac/role-permissions-pane";
import { RoleReviewDialog } from "@/components/rbac/role-review-dialog";
import { useShortDate } from "@/components/rbac/use-permission-labels";
import { useOverflowTabs } from "@/hooks/use-overflow-tabs";
import { useRoleLabel } from "@/lib/auth/role-labels";
import { setRolePermissionsAction } from "@/lib/rbac/actions";
import { activePermissionMap } from "@/lib/rbac/role-permission-diff";
import { ROLE_CREATED_EVENT } from "@/lib/rbac/events";
import { isProtectedRole } from "@/lib/rbac/copy-role-permissions";
import {
  buildPermissionRows,
  diffSets,
  safeRows,
  type PermissionAreaId,
} from "@/lib/rbac/permission-areas";
import { dropRoleDraft, getRoleDraft, roleDraftIds, setRoleDraft } from "@/lib/rbac/role-drafts";
import type { RolePane } from "@/lib/rbac/roles-view";
import type { Permission, Role } from "@/lib/rbac/types";
import { cn } from "@/lib/utils";

type Family = "all" | "GLOBAL" | "CLUB";

export interface RolesWorkspaceProps {
  roles: Role[];
  permissions: Permission[];
  canWrite: boolean;
  /** The viewer can open Auditoría: the history pane links there. */
  canAudit: boolean;
  initialRoleId?: string;
  initialPane: RolePane;
  initialCompareId?: string;
}

function permissionCount(role: Role): number {
  return role.permissions_count ?? activePermissionMap(role).size;
}

const ROLES_PATH = "/dashboard/configuration/roles";

export function RolesWorkspace({
  roles,
  permissions,
  canWrite,
  canAudit,
  initialRoleId,
  initialPane,
  initialCompareId,
}: RolesWorkspaceProps) {
  const t = useTranslations("admin.roles");
  const router = useRouter();
  const roleLabel = useRoleLabel();
  const date = useShortDate();

  const sorted = useMemo(
    () =>
      [...roles].sort(
        (a, b) =>
          Number(b.active) - Number(a.active) ||
          permissionCount(b) - permissionCount(a) ||
          roleLabel(a.role_name).localeCompare(roleLabel(b.role_name)),
      ),
    [roles, roleLabel],
  );
  const rows = useMemo(() => buildPermissionRows(permissions), [permissions]);
  const rowsById = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows]);
  const heldById = useMemo(() => {
    const map = new Map<string, ReadonlySet<string>>();
    for (const role of roles) map.set(role.role_id, new Set(activePermissionMap(role).keys()));
    return map;
  }, [roles]);
  const heldIds = useCallback((role: Role) => heldById.get(role.role_id) ?? new Set<string>(), [heldById]);

  const [selectedId, setSelectedId] = useState(
    () => (roles.some((r) => r.role_id === initialRoleId) ? initialRoleId : sorted[0]?.role_id) ?? "",
  );
  const [pane, setPane] = useState<RolePane>(initialPane);
  // The detail panes scroll sideways when a phone cuts their tab row.
  const paneTabs = useOverflowTabs(pane, 3);
  const [compareId, setCompareId] = useState(
    initialCompareId && roles.some((r) => r.role_id === initialCompareId) ? initialCompareId : "",
  );
  const [editId, setEditId] = useState("");
  const [, setVersion] = useState(0);
  const bump = () => setVersion((n) => n + 1);
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<Family>("all");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewPending, setReviewPending] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const role = roles.find((item) => item.role_id === selectedId) ?? null;
  const saved = role ? heldIds(role) : new Set<string>();
  const draftOf = (id: string) => getRoleDraft(id);
  const changeCount = (item: Role) => {
    const draft = draftOf(item.role_id);
    if (!draft) return 0;
    const diff = diffSets(heldIds(item), draft);
    return diff.added.length + diff.removed.length;
  };

  // URL mirrors the selection without navigating. A layout effect, so the
  // URL settles before the panes' passive effects call their server actions:
  // a replaceState that lands while an action is in flight strands its result.
  // Only on the list itself: under the «Nuevo rol» modal the URL belongs to it.
  useLayoutEffect(() => {
    if (window.location.pathname !== ROLES_PATH) return;
    const params = new URLSearchParams(window.location.search);
    if (selectedId) params.set("role", selectedId);
    else params.delete("role");
    if (pane !== "perms") params.set("pane", pane);
    else params.delete("pane");
    if (compareId) params.set("compare", compareId);
    else params.delete("compare");
    const qs = params.toString();
    if (qs === window.location.search.replace(/^\?/, "")) return;
    window.history.replaceState(null, "", qs ? `${ROLES_PATH}?${qs}` : ROLES_PATH);
  }, [selectedId, pane, compareId]);

  // Leaving the page with unsaved edits asks first.
  useEffect(() => {
    const pending = roleDraftIds().some((id) => {
      const item = roles.find((r) => r.role_id === id);
      return item ? changeCount(item) > 0 : false;
    });
    if (!pending) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  });

  const selectedRef = useRef<HTMLButtonElement | null>(null);
  // Bring the selected role into view inside the list only; scrollIntoView
  // would also scroll the page and hide its header.
  useEffect(() => {
    const item = selectedRef.current;
    const list = item?.closest<HTMLElement>("[data-role-list]");
    if (!item || !list) return;
    const itemTop = item.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    const itemBottom = itemTop + item.offsetHeight;
    if (itemTop < list.scrollTop) list.scrollTop = itemTop;
    else if (itemBottom > list.scrollTop + list.clientHeight) list.scrollTop = itemBottom - list.clientHeight;
  }, [selectedId]);

  function pick(id: string) {
    setSelectedId(id);
    setCompareId("");
    const target = roles.find((item) => item.role_id === id);
    setEditId(target && changeCount(target) > 0 ? id : "");
  }

  // Open the role just created in the modal, once it is in the list and the URL
  // is ours again (see the layout effect above).
  const pathname = usePathname();
  const [createdId, setCreatedId] = useState<string | null>(null);
  useEffect(() => {
    const onCreated = (event: Event) => setCreatedId((event as CustomEvent<string>).detail);
    window.addEventListener(ROLE_CREATED_EVENT, onCreated);
    return () => window.removeEventListener(ROLE_CREATED_EVENT, onCreated);
  }, []);
  if (createdId && pathname === ROLES_PATH && roles.some((item) => item.role_id === createdId)) {
    setCreatedId(null);
    setQuery("");
    pick(createdId);
  }

  const editing = Boolean(role) && editId === role?.role_id;
  const canEdit = canWrite && Boolean(role) && role!.active && !isProtectedRole(role);
  const draft = (role ? draftOf(role.role_id) : undefined) ?? saved;

  function startEdit() {
    if (!role) return;
    if (!draftOf(role.role_id)) setRoleDraft(role.role_id, saved);
    setEditId(role.role_id);
    setPane("perms");
    setCompareId("");
    bump();
  }
  function stopEdit() {
    if (!role) return;
    dropRoleDraft(role.role_id);
    setEditId("");
    bump();
  }
  function toggle(permissionId: string, checked: boolean) {
    if (!role) return;
    const next = new Set(draftOf(role.role_id) ?? saved);
    if (checked) next.add(permissionId);
    else next.delete(permissionId);
    setRoleDraft(role.role_id, next);
    bump();
  }
  function toggleArea(areaId: PermissionAreaId) {
    if (!role) return;
    const group = safeRows(rows.filter((row) => row.areaId === areaId));
    const next = new Set(draftOf(role.role_id) ?? saved);
    const allOn = group.every((row) => next.has(row.id));
    for (const row of group) {
      if (allOn) next.delete(row.id);
      else next.add(row.id);
    }
    setRoleDraft(role.role_id, next);
    bump();
  }
  function take(source: Role) {
    if (!role) return;
    const next = new Set(draftOf(role.role_id) ?? saved);
    for (const id of heldIds(source)) next.add(id);
    setRoleDraft(role.role_id, next);
    setEditId(role.role_id);
    setCompareId("");
    bump();
  }

  async function save() {
    if (!role) return;
    const ids = [...(draftOf(role.role_id) ?? saved)];
    setReviewPending(true);
    setReviewError(null);
    const result = await setRolePermissionsAction(role.role_id, ids);
    setReviewPending(false);
    if (result.error) {
      setReviewError(result.error);
      return;
    }
    toast.success(t("review.saved", { role: roleLabel(role.role_name) }));
    dropRoleDraft(role.role_id);
    setEditId("");
    setReviewOpen(false);
    bump();
    router.refresh();
  }

  const query$ = query.trim().toLowerCase();
  const visible = sorted.filter(
    (item) =>
      (family === "all" || item.role_category === family) &&
      (!query$ || roleLabel(item.role_name).toLowerCase().includes(query$) || item.role_name.includes(query$)),
  );
  const familyCount = (f: Family) => roles.filter((item) => f === "all" || item.role_category === f).length;

  if (roles.length === 0 || !role) {
    return <EmptyState icon={ShieldCheck} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  const people = role.users_count ?? null;
  const reachApp = role.role_category === "CLUB";
  const protectedRole = isProtectedRole(role);
  const total = rows.length;
  const held = permissionCount(role);
  const diff = diffSets(saved, draft);
  const changes = diff.added.length + diff.removed.length;
  const name = roleLabel(role.role_name);
  const peopleText = (count: number | null) => (count === null ? "" : t("list.people", { count }));
  const copySources = sorted
    .filter((item) => item.active && !isProtectedRole(item) && item.role_id !== role.role_id)
    .map((item) => ({ role: item, label: roleLabel(item.role_name), ids: heldIds(item) }));
  const lastChange = role.last_change;

  const groupItems = (category: "GLOBAL" | "CLUB") => visible.filter((item) => item.role_category === category);
  const renderGroup = (category: "GLOBAL" | "CLUB", title: string) => {
    const list = groupItems(category);
    if (list.length === 0) return null;
    return (
      <li key={category} role="presentation">
        <div className="flex items-center gap-1.5 px-2 pt-3 pb-1 text-muted-foreground text-xs">
          <b className="font-semibold text-foreground">{title}</b>
          <span className="tabular-nums">{list.length}</span>
        </div>
        <ul className="space-y-0.5" aria-label={title}>
          {list.map((item) => {
            const n = changeCount(item);
            const current = item.role_id === role.role_id;
            return (
              <li key={item.role_id}>
                <button
                  type="button"
                  ref={current ? selectedRef : undefined}
                  aria-current={current ? "true" : undefined}
                  onClick={() => pick(item.role_id)}
                  className={cn(
                    "grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-2 rounded-md px-2 py-1.5 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    current && "bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft",
                    !item.active && "opacity-60",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1.5 font-medium text-sm">
                    {isProtectedRole(item) ? <Lock className="size-3.5 shrink-0" aria-hidden /> : null}
                    <span className="truncate">{roleLabel(item.role_name)}</span>
                  </span>
                  <span className="text-muted-foreground text-xs tabular-nums">{permissionCount(item)}</span>
                  <span className={cn("text-xs", n > 0 ? "font-medium text-primary" : "text-muted-foreground")}>
                    {n > 0
                      ? t("list.draft", { count: n })
                      : !item.active
                        ? t("inactive")
                        : peopleText(item.users_count ?? null)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </li>
    );
  };

  const ScopeIcon: LucideIcon = reachApp ? Building2 : ShieldCheck;
  const panes: Array<[RolePane, string, number | null]> = [
    ["perms", t("panes.perms"), held],
    ["people", t("panes.people"), people],
    ["history", t("panes.history"), null],
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5 min-[900px]:hidden">
        <Label htmlFor="role-picker">{t("list.picker")}</Label>
        <NativeSelect id="role-picker" className="w-full" value={role.role_id} onChange={(event) => pick(event.target.value)}>
          {(["GLOBAL", "CLUB"] as const).map((category) => (
            <optgroup key={category} label={category === "GLOBAL" ? t("list.groupGlobal") : t("list.groupClub")}>
              {sorted
                .filter((item) => item.role_category === category)
                .map((item) => (
                  <option key={item.role_id} value={item.role_id}>
                    {roleLabel(item.role_name)} · {permissionCount(item)}
                  </option>
                ))}
            </optgroup>
          ))}
        </NativeSelect>
      </div>

      <div className="grid items-start gap-4 min-[900px]:grid-cols-[280px_minmax(0,1fr)]">
        <nav
          aria-label={t("list.label")}
          className="sticky top-3 hidden max-h-[calc(100vh-24px)] flex-col overflow-hidden rounded-xl border bg-card min-[900px]:flex"
        >
          <div className="flex flex-col gap-2 border-b p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("list.search")}
                aria-label={t("list.search")}
                className="pl-8"
              />
            </div>
            <Segmented
              size="sm"
              fill
              label={t("list.family")}
              value={family}
              onChange={setFamily}
              options={[
                { value: "all", label: `${t("list.familyAll")} ${familyCount("all")}` },
                { value: "GLOBAL", label: `${t("list.familyGlobal")} ${familyCount("GLOBAL")}` },
                { value: "CLUB", label: `${t("list.familyClub")} ${familyCount("CLUB")}` },
              ]}
            />
          </div>
          {visible.length === 0 ? (
            <p className="p-4 text-muted-foreground text-sm">{t("list.none")}</p>
          ) : (
            <ul data-role-list className="min-h-0 overflow-auto px-1.5 pb-2">
              {renderGroup("GLOBAL", t("list.groupGlobal"))}
              {renderGroup("CLUB", t("list.groupClub"))}
            </ul>
          )}
        </nav>

        <section aria-labelledby="role-title" className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4">
          <header className="flex flex-wrap items-start gap-3">
            <div className="flex min-w-60 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-3 text-muted-foreground text-xs">
                <span className="inline-flex items-center gap-1">
                  <ScopeIcon className="size-3.5" aria-hidden />
                  {reachApp ? t("detail.scopeClub") : t("detail.scopeGlobal")}
                </span>
                {protectedRole ? (
                  <span className="inline-flex items-center gap-1">
                    <Lock className="size-3.5" aria-hidden />
                    {t("protected")}
                  </span>
                ) : null}
                {!role.active ? <span>{t("inactive")}</span> : null}
              </span>
              <h2 id="role-title" className="font-semibold text-xl tracking-tight">
                {name}
              </h2>
              <p className="text-muted-foreground text-sm">
                {role.role_name}
                {people !== null ? ` · ${t("list.people", { count: people })} ${t(reachApp ? "detail.reachApp" : "detail.reachPanel")}` : ""}
                {" · "}
                <b className="font-semibold text-foreground tabular-nums">{t("detail.permissionsOf", { held, total })}</b>
                {lastChange
                  ? ` · ${
                      lastChange.actor_name
                        ? t("detail.changedBy", { date: date(lastChange.at), name: lastChange.actor_name })
                        : t("detail.changed", { date: date(lastChange.at) })
                    }`
                  : ""}
              </p>
            </div>
            {canEdit ? (
              <div className="flex flex-wrap items-center gap-2">
                {editing ? (
                  <>
                    <Button type="button" variant="outline" onClick={() => setCopyOpen(true)}>
                      <Copy className="size-4" aria-hidden />
                      {t("detail.copy")}
                    </Button>
                    <Button type="button" variant="ghost" onClick={stopEdit}>
                      {t("detail.cancel")}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button type="button" variant="ghost" onClick={() => setDeactivating(true)}>
                      {t("detail.deactivate")}
                    </Button>
                    <Button type="button" onClick={startEdit}>
                      <Pencil className="size-4" aria-hidden />
                      {t("detail.edit")}
                    </Button>
                  </>
                )}
              </div>
            ) : null}
          </header>

          {protectedRole ? (
            <p className="rounded-md bg-muted/60 px-3 py-2 text-sm">{t("detail.protectedNote")}</p>
          ) : null}
          {editing ? <p className="font-medium text-primary text-sm">{t("detail.editing")}</p> : null}

          {/* The rule sits on the wrapper so the edge fade clips the tabs, not the line. */}
          <div className="min-w-0 border-b">
            <div
              {...paneTabs}
              role="tablist"
              aria-label={name}
              className="-mb-px flex gap-1 overflow-x-auto overscroll-x-contain"
            >
              {panes.map(([value, label, count]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={pane === value}
                  onClick={() => setPane(value)}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 font-medium text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    pane === value
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                  {count !== null ? <span className="text-muted-foreground text-xs tabular-nums">{count}</span> : null}
                </button>
              ))}
            </div>
          </div>

          <div role="tabpanel" className="min-w-0">
            {pane === "perms" ? (
              <>
                <RolePermissionsPane
                  key={role.role_id}
                  role={role}
                  roles={sorted}
                  rows={rows}
                  canWrite={canWrite}
                  editing={editing}
                  draft={draft}
                  saved={saved}
                  compareId={compareId}
                  onCompareChange={setCompareId}
                  onToggle={toggle}
                  onToggleArea={toggleArea}
                  onStartEdit={startEdit}
                  onTake={take}
                  roleLabel={roleLabel}
                  heldIds={heldIds}
                />
                {editing && changes > 0 ? (
                  <div
                    role="region"
                    aria-label={t("savebar.label")}
                    className="sticky bottom-3 z-10 mt-3 flex flex-wrap items-center gap-3 rounded-xl border bg-background p-3 shadow-lg"
                  >
                    <p className="min-w-0 flex-1 text-sm">
                      <b className="font-semibold">{t("savebar.title", { count: changes, role: name })}</b>
                      {" · "}
                      {t("savebar.summary", { added: diff.added.length, removed: diff.removed.length })}
                      <small className="block text-muted-foreground text-xs">
                        {people
                          ? t(reachApp ? "savebar.peopleApp" : "savebar.peoplePanel", { count: people })
                          : t("savebar.nobody")}
                      </small>
                    </p>
                    <Button type="button" variant="outline" onClick={stopEdit}>
                      {t("savebar.discard")}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        setReviewError(null);
                        setReviewOpen(true);
                      }}
                    >
                      {t("savebar.review")}
                    </Button>
                  </div>
                ) : null}
              </>
            ) : pane === "people" ? (
              <RoleHoldersPane key={role.role_id} roleId={role.role_id} isClubRole={reachApp} roleName={name} />
            ) : (
              <RoleHistoryPane
                key={role.role_id}
                roleId={role.role_id}
                auditHref={
                  canAudit
                    ? `/dashboard/configuration/audit?category=permissions&entity_id=${encodeURIComponent(role.role_id)}`
                    : null
                }
              />
            )}
          </div>
        </section>
      </div>

      <RoleReviewDialog
        open={reviewOpen}
        roleLabel={name}
        rowsById={rowsById}
        saved={saved}
        draft={draft}
        people={people}
        reachApp={reachApp}
        pending={reviewPending}
        error={reviewError}
        onCancel={() => setReviewOpen(false)}
        onConfirm={() => void save()}
      />
      {copyOpen ? (
        <RoleCopyDialog
          open
          targetLabel={name}
          current={draft}
          sources={copySources}
          onCancel={() => setCopyOpen(false)}
          onPick={(ids) => {
            setRoleDraft(role.role_id, ids);
            setCopyOpen(false);
            bump();
          }}
        />
      ) : null}
      {deactivating ? (
        <RoleDeactivateDialog
          role={role}
          label={name}
          onClose={() => setDeactivating(false)}
          onDone={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}

