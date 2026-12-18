import { Eye, Pencil, RotateCcw, Trash2 } from "lucide-react";

import type { RowAction } from "@/components/shared/row-actions";

export type CatalogRowActionsOptions = {
  inactive: boolean;
  canEdit: boolean;
  /** Super admin only: the delete capability of the screen. */
  canDelete: boolean;
  labels: { edit: string; viewKids: string; deactivate: string; reactivate: string };
  onEdit?: (() => void) | undefined;
  /** Link that edits on its own page instead of a dialog. */
  editHref?: string | undefined;
  kidsHref?: string | undefined;
  onDeactivate: () => void;
  onReactivate: () => void;
  disabled?: boolean | undefined;
};

/**
 * The row menu of a catalog list: «Editar», «Ver <hijos>» when the catalog has
 * a child catalog, and «Desactivar…» (Activos) or «Reactivar» (Inactivos) only
 * with the delete capability. Inactive rows are read-only without it.
 */
export function catalogRowActions({
  inactive,
  canEdit,
  canDelete,
  labels,
  onEdit,
  editHref,
  kidsHref,
  onDeactivate,
  onReactivate,
  disabled,
}: CatalogRowActionsOptions): RowAction[] {
  const edit: RowAction = {
    label: labels.edit,
    icon: Pencil,
    ...(editHref ? { href: editHref } : onEdit ? { onSelect: onEdit } : {}),
    hidden: !canEdit,
    ...(disabled ? { disabled } : {}),
  };
  const kids: RowAction = {
    label: labels.viewKids,
    icon: Eye,
    ...(kidsHref ? { href: kidsHref } : {}),
    hidden: !kidsHref,
  };
  const status: RowAction = inactive
    ? { label: labels.reactivate, icon: RotateCcw, onSelect: onReactivate, hidden: !canDelete, ...(disabled ? { disabled } : {}) }
    : {
        label: labels.deactivate,
        icon: Trash2,
        destructive: true,
        onSelect: onDeactivate,
        hidden: !canDelete,
        ...(disabled ? { disabled } : {}),
      };
  return [edit, kids, status];
}
