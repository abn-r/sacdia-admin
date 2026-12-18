"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus, Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { usePermissionLabels, useShortDate } from "@/components/rbac/use-permission-labels";
import { listAdminUsers, type AdminUser } from "@/lib/api/admin-users";
import { getAdminUserDisplayName, getAdminUserSecondaryLabel } from "@/lib/admin-users/display";
import {
  grantUserPermissionAction,
  listDirectGrantsAction,
  revokeUserPermissionAction,
} from "@/lib/rbac/actions";
import {
  PERMISSION_AREAS,
  buildPermissionRows,
  groupRowsByArea,
  splitPermissionKey,
} from "@/lib/rbac/permission-areas";
import type { DirectGrant, Paginated, Permission } from "@/lib/rbac/types";

const PAGE_SIZE = 20;

export function DirectGrantsTab({ permissions }: { permissions: Permission[] }) {
  const t = useTranslations("admin.roles.direct");
  const labels = usePermissionLabels();
  const date = useShortDate();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{
    key: string;
    result: Awaited<ReturnType<typeof listDirectGrantsAction>>;
  } | null>(null);
  const requestKey = `${debounced}|${page}|${attempt}`;
  const state: { status: "loading" } | { status: "error"; message: string } | { status: "ok"; data: Paginated<DirectGrant> } =
    !loaded || loaded.key !== requestKey
      ? { status: "loading" }
      : loaded.result.ok
        ? { status: "ok", data: loaded.result.data }
        : { status: "error", message: loaded.result.error };
  const [granting, setGranting] = useState(false);
  const [removing, setRemoving] = useState<DirectGrant | null>(null);
  const [removePending, setRemovePending] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    void listDirectGrantsAction({ q: debounced, page, limit: PAGE_SIZE }).then((result) => {
      if (!cancelled) setLoaded({ key: requestKey, result });
    });
    return () => {
      cancelled = true;
    };
  }, [debounced, page, requestKey]);

  const label = (grant: DirectGrant) => {
    const { resource, action } = splitPermissionKey(grant.permission_name);
    return labels.permission({ resource, action });
  };
  const areaOf = (grant: DirectGrant) => {
    const { resource } = splitPermissionKey(grant.permission_name);
    const area = PERMISSION_AREAS.find((item) => item.resources.includes(resource));
    return labels.area(area?.id ?? "other");
  };

  async function remove() {
    if (!removing) return;
    setRemovePending(true);
    const result = await revokeUserPermissionAction(removing.user_id, removing.permission_id);
    setRemovePending(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success(t("removed"));
    setRemoving(null);
    setAttempt((n) => n + 1);
  }

  const grantButton = (
    <Button type="button" variant="outline" onClick={() => setGranting(true)}>
      <Plus className="size-4" aria-hidden />
      {t("grant")}
    </Button>
  );

  let body: React.ReactNode;
  if (state.status === "loading") {
    body = (
      <div className="space-y-2" aria-busy="true" aria-label={t("loading")}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  } else if (state.status === "error") {
    body = (
      <div className="flex flex-col items-start gap-2" role="alert">
        <p className="text-sm">{state.message}</p>
        <Button type="button" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
          {t("retry")}
        </Button>
      </div>
    );
  } else if (state.data.total === 0 && !debounced) {
    body = (
      <EmptyState icon={UserRound} title={t("emptyTitle")} description={t("emptyDescription")}>
        {grantButton}
      </EmptyState>
    );
  } else if (state.data.items.length === 0) {
    body = <EmptyState icon={Search} variant="no-results" title={t("noMatchTitle")} description={t("noMatchDescription")} />;
  } else {
    const pages = Math.max(1, Math.ceil(state.data.total / PAGE_SIZE));
    body = (
      <>
        <Table aria-label={t("tableLabel")}>
          <TableHeader>
            <TableRow>
              <TableHead>{t("cols.person")}</TableHead>
              <TableHead>{t("cols.permission")}</TableHead>
              <TableHead>{t("cols.area")}</TableHead>
              <TableHead>{t("cols.since")}</TableHead>
              <TableHead>
                <span className="sr-only">{t("cols.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.data.items.map((grant) => (
              <TableRow key={grant.user_permission_id}>
                <TableCell>
                  <div className="font-medium">{grant.user_name}</div>
                  <div className="text-muted-foreground text-xs">{grant.email ?? t("noEmail")}</div>
                </TableCell>
                <TableCell>
                  <div>{label(grant)}</div>
                  <div className="font-mono text-muted-foreground text-xs">{grant.permission_name}</div>
                </TableCell>
                <TableCell>{areaOf(grant)}</TableCell>
                <TableCell className="tabular-nums">{date(grant.since)}</TableCell>
                <TableCell className="text-right">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setRemoving(grant)}>
                    {t("remove")}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {state.data.total > PAGE_SIZE ? (
          <nav className="flex items-center justify-between gap-2" aria-label={t("paginationLabel")}>
            <span className="text-muted-foreground text-xs">{t("page", { page, pages, total: state.data.total })}</span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>
                {t("previous")}
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>
                {t("next")}
              </Button>
            </div>
          </nav>
        ) : null}
      </>
    );
  }

  return (
    <section aria-label={t("heading")} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-base">{t("heading")}</h2>
        <div className="relative ml-auto w-full sm:w-72">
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
        {state.status === "ok" && state.data.total > 0 ? grantButton : null}
      </div>
      {body}

      {granting ? (
        <GrantDialog
          permissions={permissions}
          onClose={() => setGranting(false)}
          onDone={() => {
            setGranting(false);
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}

      <AlertDialog open={Boolean(removing)} onOpenChange={(open) => !open && !removePending && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("removeTitle", { name: removing?.user_name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>
              {removing ? t("removeBody", { name: removing.user_name, permission: label(removing) }) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removePending}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removePending}
              onClick={(event) => {
                event.preventDefault();
                void remove();
              }}
            >
              {t("removeConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function GrantDialog({
  permissions,
  onClose,
  onDone,
}: {
  permissions: Permission[];
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("admin.roles.direct.dialog");
  const tc = useTranslations("admin.roles.direct");
  const labels = usePermissionLabels();
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<AdminUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [person, setPerson] = useState<AdminUser | null>(null);
  const [permissionId, setPermissionId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const groups = useMemo(() => groupRowsByArea(buildPermissionRows(permissions)), [permissions]);
  const displayName = (user: AdminUser) =>
    getAdminUserDisplayName(user, { deletedAccount: t("deletedAccount"), fallback: t("noName") });

  async function find() {
    const q = search.trim();
    if (!q) return;
    setSearching(true);
    setError(null);
    try {
      const result = await listAdminUsers({ search: q, page: 1, limit: 8 });
      setPeople(result.items);
      if (result.items.length === 0) setError(t("noPeople"));
    } catch {
      setError(t("searchFailed"));
    } finally {
      setSearching(false);
    }
  }

  async function submit() {
    if (!person) return setError(t("pickPerson"));
    if (!permissionId) return setError(t("pickPermission"));
    setPending(true);
    setError(null);
    const result = await grantUserPermissionAction(person.user_id, permissionId);
    setPending(false);
    if (result.error) return setError(result.error);
    toast.success(tc("granted"));
    onDone();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("hint")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="grant-person">{t("person")}</Label>
            <div className="flex gap-2">
              <Input
                id="grant-person"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void find();
                  }
                }}
                placeholder={t("personPlaceholder")}
                autoComplete="off"
              />
              <Button type="button" variant="outline" loading={searching} disabled={!search.trim()} onClick={() => void find()}>
                {t("search")}
              </Button>
            </div>
            {people.length > 0 ? (
              <ul className="divide-y rounded-md border" aria-label={t("results")}>
                {people.map((user) => (
                  <li key={user.user_id}>
                    <button
                      type="button"
                      aria-pressed={person?.user_id === user.user_id}
                      onClick={() => setPerson(user)}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted/50 aria-pressed:bg-primary-soft"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-sm">{displayName(user)}</span>
                        <span className="block truncate text-muted-foreground text-xs">
                          {getAdminUserSecondaryLabel(user, { anonymized: t("anonymized"), fallback: t("noEmail") })}
                        </span>
                      </span>
                      <span className="shrink-0 text-muted-foreground text-xs">
                        {person?.user_id === user.user_id ? t("selected") : t("select")}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {person ? (
              <p className="text-sm">
                {t("chosen")} <b className="font-medium">{displayName(person)}</b>
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="grant-permission">{t("permission")}</Label>
            <NativeSelect
              id="grant-permission"
              className="w-full"
              value={permissionId}
              onChange={(event) => setPermissionId(event.target.value)}
            >
              <option value="">{t("permissionPlaceholder")}</option>
              {groups.map((area) => (
                <optgroup key={area.id} label={labels.area(area.id)}>
                  {area.rows.map((row) => (
                    <option key={row.id} value={row.id}>
                      {labels.permission(row)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </div>
          {error ? (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-destructive text-sm">
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button type="button" onClick={() => void submit()} loading={pending}>
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
