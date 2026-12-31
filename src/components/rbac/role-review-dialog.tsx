"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, History, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePermissionLabels } from "@/components/rbac/use-permission-labels";
import {
  computeRisks,
  diffSets,
  groupRowsByArea,
  hasRisks,
  type PermissionRow,
} from "@/lib/rbac/permission-areas";

export interface RoleReviewDialogProps {
  open: boolean;
  roleLabel: string;
  /** Keyed by permission id; every active permission. */
  rowsById: ReadonlyMap<string, PermissionRow>;
  saved: ReadonlySet<string>;
  draft: ReadonlySet<string>;
  /** People holding the role (null when unknown). */
  people: number | null;
  /** Roles of club are felt in the app; global ones in the panel and the app. */
  reachApp: boolean;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function RoleReviewDialog({
  open,
  roleLabel,
  rowsById,
  saved,
  draft,
  people,
  reachApp,
  pending,
  error,
  onCancel,
  onConfirm,
}: RoleReviewDialogProps) {
  const t = useTranslations("admin.roles.review");
  const labels = usePermissionLabels();
  const diff = useMemo(() => diffSets(saved, draft), [saved, draft]);
  const risks = useMemo(() => computeRisks(rowsById, saved, draft), [rowsById, saved, draft]);

  const list = (ids: string[]) => {
    const rows = ids.map((id) => rowsById.get(id)).filter((row): row is PermissionRow => Boolean(row));
    return groupRowsByArea(rows).map((area) => (
      <li key={area.id} className="space-y-0.5">
        <b className="text-sm font-medium">{labels.area(area.id)}</b>
        <small className="block text-muted-foreground text-xs">
          {area.rows.map((row) => `${labels.resource(row.resource)}: ${labels.action(row.action).toLowerCase()}`).join(" · ")}
        </small>
      </li>
    ));
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next && !pending ? onCancel() : undefined)}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t("summary", { role: roleLabel, before: saved.size, after: draft.size })}{" "}
            {people
              ? t(reachApp ? "peopleApp" : "peoplePanel", { count: people })
              : t("nobody")}
          </DialogDescription>
        </DialogHeader>

        {hasRisks(risks) ? (
          <div className="space-y-2">
            {risks.areasEmptied.length > 0 ? (
              <Risk>
                {t("riskAreaEmptied", {
                  role: roleLabel,
                  areas: risks.areasEmptied.map((id) => labels.area(id)).join(", "),
                })}
              </Risk>
            ) : null}
            {risks.sensitiveGained.length > 0 ? (
              <Risk>
                {t("riskSensitive", {
                  list: risks.sensitiveGained.map((row) => labels.permission(row).toLowerCase()).join(", "),
                })}
              </Risk>
            ) : null}
            {risks.deleteGained.length > 0 ? (
              <Risk>{t("riskDelete", { count: risks.deleteGained.length })}</Risk>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          {diff.added.length > 0 ? (
            <section aria-label={t("gain", { count: diff.added.length })}>
              <h4 className="mb-2 flex items-center gap-1.5 font-semibold text-sm">
                <Plus className="size-3.5" aria-hidden />
                {t("gain", { count: diff.added.length })}
              </h4>
              <ul className="space-y-2">{list(diff.added)}</ul>
            </section>
          ) : null}
          {diff.removed.length > 0 ? (
            <section aria-label={t("lose", { count: diff.removed.length })}>
              <h4 className="mb-2 flex items-center gap-1.5 font-semibold text-sm">
                <Minus className="size-3.5" aria-hidden />
                {t("lose", { count: diff.removed.length })}
              </h4>
              <ul className="space-y-2">{list(diff.removed)}</ul>
            </section>
          ) : null}
        </div>

        <p className="flex items-start gap-2 text-muted-foreground text-xs">
          <History className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("historyNote")}
        </p>
        {error ? (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-destructive text-sm">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={onConfirm} loading={pending}>
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Risk({ children }: { children: React.ReactNode }) {
  return (
    <div role="note" className="flex items-start gap-2 rounded-md bg-warning/15 px-3 py-2 text-sm">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <span>{children}</span>
    </div>
  );
}
