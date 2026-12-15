"use client";

import { useState } from "react";
import { Check, MinusCircle, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { RowActions } from "@/components/shared/row-actions";
import {
  createResourceCategory,
  deleteResourceCategory,
  updateResourceCategory,
  type ResourceCategory,
} from "@/lib/api/resources";
import { CATEGORY_NAME_MAX } from "@/lib/resources/resource-display";
import { ReadOnlyLine, useResourceWords } from "./resource-bits";

export type CategoryRights = { create: boolean; update: boolean; delete: boolean };

type Editing = null | "new" | number;
type Pending =
  | { kind: "deactivate"; category: ResourceCategory }
  | { kind: "inUse"; category: ResourceCategory }
  | { kind: "delete"; category: ResourceCategory }
  | null;

/**
 * «Categorías de recursos» (contract §5.3, mockup `v3.js:1082-1191`): one
 * global list edited in place. Only super admin and administration change
 * it; territorial roles use it when they upload (decision S3).
 */
export function CategoriesSheet({
  open,
  onClose,
  categories,
  failed,
  onRetry,
  rights,
  canUpload,
  onChanged,
  onFilterBy,
}: {
  open: boolean;
  onClose: () => void;
  categories: ResourceCategory[];
  failed: boolean;
  onRetry: () => void;
  rights: CategoryRights;
  /** The viewer uploads resources (territorial roles): the read-only line says they use the list. */
  canUpload: boolean;
  onChanged: () => void;
  /** «{n} recursos»: filter the library by this category and close. */
  onFilterBy: (categoryId: number) => void;
}) {
  const t = useTranslations("ops.resources.categories");
  const { n } = useResourceWords();
  const [editing, setEditing] = useState<Editing>(null);
  const [pending, setPending] = useState<Pending>(null);

  const active = categories.filter((category) => category.active).length;
  let readOnly: string | null = null;
  if (!rights.update) readOnly = canUpload ? t("readOnlyUploader") : t("readOnlyReader");
  else if (!rights.delete) readOnly = t("noDelete");

  async function toggle(category: ResourceCategory) {
    await updateResourceCategory(category.resource_category_id, { active: !category.active });
    toast.success(category.active ? t("deactivated", { name: category.name }) : t("activated", { name: category.name }));
    onChanged();
  }

  function askToggle(category: ResourceCategory) {
    if (category.active && (category.resource_count ?? 0) > 0) {
      setPending({ kind: "deactivate", category });
      return;
    }
    toggle(category).catch((error: unknown) =>
      toast.error(error instanceof Error && error.message ? error.message : t("failed")),
    );
  }

  function askDelete(category: ResourceCategory) {
    setPending({ kind: (category.resource_count ?? 0) > 0 ? "inUse" : "delete", category });
  }

  async function remove(category: ResourceCategory) {
    await deleteResourceCategory(category.resource_category_id);
    toast.success(t("deleted", { name: category.name }));
    onChanged();
  }

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <SheetContent className="flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[600px]">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg font-semibold tracking-tight">{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {readOnly ? <ReadOnlyLine>{readOnly}</ReadOnlyLine> : null}
          {failed ? (
            <InlineNotice
              action={
                <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                  {t("retry")}
                </Button>
              }
            >
              {t("error")}
            </InlineNotice>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">{t("summary", { count: active, n: n(active) })}</p>
                {rights.create && editing !== "new" ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditing("new")}>
                    <Plus aria-hidden />
                    {t("new")}
                  </Button>
                ) : null}
              </div>
              {editing === "new" ? (
                <div className="rounded-xl bg-card p-4 shadow-card">
                  <CategoryForm category={null} onDone={() => setEditing(null)} onSaved={onChanged} />
                </div>
              ) : null}
              {categories.length === 0 ? (
                <EmptyState icon={Tag} title={t("emptyTitle")} description={t("emptyText")} />
              ) : (
                <ul className="divide-y rounded-xl bg-card shadow-card">
                  {categories.map((category) =>
                    editing === category.resource_category_id ? (
                      <li key={category.resource_category_id} className="p-4">
                        <CategoryForm category={category} onDone={() => setEditing(null)} onSaved={onChanged} />
                      </li>
                    ) : (
                      <li key={category.resource_category_id} className="flex items-center gap-3 px-4 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{category.name}</span>
                          {category.description ? (
                            <span className="block truncate text-xs text-muted-foreground">{category.description}</span>
                          ) : null}
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {(category.resource_count ?? 0) > 0 ? (
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              className="h-auto px-0 tabular-nums"
                              onClick={() => onFilterBy(category.resource_category_id)}
                            >
                              {t("resources", { count: category.resource_count ?? 0, n: n(category.resource_count ?? 0) })}
                            </Button>
                          ) : category.resource_count === 0 ? (
                            <span className="text-sm text-muted-foreground">{t("noResources")}</span>
                          ) : null}
                          {category.active ? null : <StatusBadge intent="neutral" size="sm" label={t("inactive")} />}
                          <RowActions
                            label={category.name}
                            actions={[
                              {
                                label: t("edit"),
                                icon: Pencil,
                                hidden: !rights.update,
                                onSelect: () => setEditing(category.resource_category_id),
                              },
                              {
                                label: category.active ? t("deactivate") : t("activate"),
                                icon: category.active ? MinusCircle : Check,
                                hidden: !rights.update,
                                onSelect: () => askToggle(category),
                              },
                              {
                                label: t("delete"),
                                icon: Trash2,
                                destructive: true,
                                hidden: !rights.delete,
                                onSelect: () => askDelete(category),
                              },
                            ]}
                          />
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </>
          )}
        </div>
      </SheetContent>

      <ConfirmDialog
        open={pending?.kind === "deactivate"}
        onOpenChange={(next) => (next ? undefined : setPending(null))}
        title={t("deactivateTitle", { name: pending?.category.name ?? "" })}
        description={t("deactivateText", { count: pending?.category.resource_count ?? 0 })}
        confirmLabel={t("deactivateAction")}
        onConfirm={() => (pending ? toggle(pending.category) : undefined)}
      />
      <ConfirmDialog
        open={pending?.kind === "delete"}
        onOpenChange={(next) => (next ? undefined : setPending(null))}
        tone="destructive"
        title={t("deleteTitle", { name: pending?.category.name ?? "" })}
        description={t("deleteText")}
        confirmLabel={t("deleteAction")}
        onConfirm={() => (pending ? remove(pending.category) : undefined)}
      />
      <AlertDialog open={pending?.kind === "inUse"} onOpenChange={(next) => (next ? undefined : setPending(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("inUseTitle", { name: pending?.category.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("inUseText", { count: pending?.category.resource_count ?? 0 })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setPending(null)}>{t("inUseAction")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sheet>
  );
}

function CategoryForm({
  category,
  onDone,
  onSaved,
}: {
  category: ResourceCategory | null;
  onDone: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("ops.resources.categories");
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [invalid, setInvalid] = useState(false);
  const [saving, setSaving] = useState(false);
  const idBase = category ? `category-${category.resource_category_id}` : "category-new";

  async function save() {
    if (!name.trim()) {
      setInvalid(true);
      document.getElementById(`${idBase}-name`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const payload = { name: name.trim(), description: description.trim() };
      if (category) await updateResourceCategory(category.resource_category_id, payload);
      else await createResourceCategory({ ...payload, active: true });
      toast.success(category ? t("saved") : t("created", { name: payload.name }));
      onDone();
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : t("failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!saving) void save();
      }}
    >
      <fieldset disabled={saving} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-name`}>{t("name")}</Label>
          <Input
            id={`${idBase}-name`}
            autoFocus
            maxLength={CATEGORY_NAME_MAX}
            autoComplete="off"
            value={name}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${idBase}-name-error` : undefined}
            onChange={(event) => {
              setName(event.target.value);
              setInvalid(false);
            }}
          />
          {invalid ? (
            <p id={`${idBase}-name-error`} className="text-sm text-destructive">
              {t("nameRequired")}
            </p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-description`}>
            {t("descriptionLabel")} <span className="font-normal text-muted-foreground">{t("optional")}</span>
          </Label>
          <Textarea
            id={`${idBase}-description`}
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onDone}>
            {t("cancel")}
          </Button>
          <Button type="submit" size="sm" loading={saving}>
            {category ? t("save") : t("create")}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
