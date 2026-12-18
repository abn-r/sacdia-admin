"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { diffSets } from "@/lib/rbac/permission-areas";
import type { Role } from "@/lib/rbac/types";

export interface RoleCopyDialogProps {
  open: boolean;
  targetLabel: string;
  /** Working set of the target (what a copy would replace). */
  current: ReadonlySet<string>;
  /** Roles the permissions can be copied from (the target and protected ones already left out). */
  sources: Array<{ role: Role; label: string; ids: ReadonlySet<string> }>;
  onCancel: () => void;
  onPick: (ids: ReadonlySet<string>) => void;
}

export function RoleCopyDialog({ open, targetLabel, current, sources, onCancel, onPick }: RoleCopyDialogProps) {
  const t = useTranslations("admin.roles.copy");
  const [sourceId, setSourceId] = useState(sources[0]?.role.role_id ?? "");
  const source = sources.find((item) => item.role.role_id === sourceId) ?? sources[0];
  const diff = source ? diffSets(current, source.ids) : null;

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onCancel() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title", { role: targetLabel })}</DialogTitle>
          <DialogDescription>{t("description", { role: targetLabel })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="copy-source">{t("from")}</Label>
          <NativeSelect
            id="copy-source"
            className="w-full"
            value={source?.role.role_id ?? ""}
            onChange={(event) => setSourceId(event.target.value)}
          >
            {sources.map((item) => (
              <option key={item.role.role_id} value={item.role.role_id}>
                {t("option", { name: item.label, count: item.ids.size })}
              </option>
            ))}
          </NativeSelect>
          {source && diff ? (
            <p className="text-muted-foreground text-sm" role="status">
              {t("summary", {
                role: targetLabel,
                before: current.size,
                after: source.ids.size,
                gained: diff.added.length,
                lost: diff.removed.length,
              })}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="button" disabled={!source} onClick={() => source && onPick(source.ids)}>
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
