"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  activeInCategory,
  moveCategoryUp,
  type AchievementRow,
  type CategoryRow,
} from "@/lib/achievements/admin-list";
import {
  createAchievementCategoryAction,
  deleteAchievementCategoryAction,
  reorderAchievementCategoriesAction,
  updateAchievementCategoryAction,
  type AchievementActionState,
} from "@/lib/achievements/actions";

import { CategoryGlyph } from "./achievement-medal";
import { CategoryFormDialog } from "./category-form-dialog";

interface CategoriesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CategoryRow[];
  rows: AchievementRow[];
  canManage: boolean;
}

/** Categories: reorder, edit, add and remove. One with active achievements cannot be removed. */
export function CategoriesSheet({ open, onOpenChange, categories, rows, canManage }: CategoriesSheetProps) {
  const t = useTranslations("achievements.categoriesSheet");
  const tToast = useTranslations("achievements.toasts");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [removing, setRemoving] = useState<CategoryRow | null>(null);

  const [createState, createAction] = useActionState<AchievementActionState, FormData>(
    async (prev, formData) => {
      const result = await createAchievementCategoryAction(prev, formData);
      if (result.ok) {
        toast.success(tToast("categoryCreated"));
        setCreateOpen(false);
        router.refresh();
      }
      return result;
    },
    {},
  );
  const [updateState, updateAction] = useActionState<AchievementActionState, FormData>(
    async (prev, formData) => {
      const result = await updateAchievementCategoryAction(prev, formData);
      if (result.ok) {
        toast.success(tToast("categoryUpdated"));
        setEditing(null);
        router.refresh();
      }
      return result;
    },
    {},
  );

  function moveUp(id: number) {
    const next = moveCategoryUp(categories, id);
    startTransition(async () => {
      const result = await reorderAchievementCategoriesAction(
        next.map((category) => category.id),
        categories.map((category) => category.id),
      );
      if (result.error) toast.error(result.error);
      else router.refresh();
    });
  }

  function askRemove(category: CategoryRow) {
    const active = activeInCategory(rows, category.id);
    if (active > 0) {
      toast.error(t("blocked", { name: category.name, count: active }));
      return;
    }
    setRemoving(category);
  }

  async function confirmRemove() {
    if (!removing) return;
    const formData = new FormData();
    formData.set("id", String(removing.id));
    const result = await deleteAchievementCategoryAction({}, formData);
    if (result.error) throw new Error(result.error);
    toast.success(t("removed", { name: removing.name }));
    router.refresh();
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        >
          <SheetHeader className="border-b px-6 py-5">
            <SheetTitle>{t("title")}</SheetTitle>
            <SheetDescription>{t("description")}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-5">
            {categories.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t("empty")}</p>
            ) : (
              <ul className="divide-y rounded-xl border">
                {categories.map((category, index) => {
                  const active = activeInCategory(rows, category.id);
                  return (
                    <li key={category.id} className="flex items-center gap-3 px-4 py-3">
                      <CategoryGlyph name={category.icon} className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 text-sm">
                        <b className="block truncate font-medium">{category.name}</b>
                        <small className="block truncate text-muted-foreground text-xs">
                          {category.description ? `${category.description} · ` : ""}
                          {t("activeCount", { count: active })}
                        </small>
                      </span>
                      {canManage ? (
                        <span className="inline-flex shrink-0 gap-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("moveUp", { name: category.name })}
                            disabled={index === 0 || pending}
                            onClick={() => moveUp(category.id)}
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("edit", { name: category.name })}
                            onClick={() => setEditing(category)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("remove", { name: category.name })}
                            onClick={() => askRemove(category)}
                          >
                            <Trash2 />
                          </Button>
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
            {canManage ? (
              <p className="text-muted-foreground text-xs">{t("note")}</p>
            ) : null}
          </div>
          {canManage ? (
            <div className="border-t px-6 py-4">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(true)}>
                <Plus aria-hidden="true" />
                {t("new")}
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <CategoryFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        formAction={createAction}
        actionState={createState}
      />
      {editing ? (
        <CategoryFormDialog
          open
          onOpenChange={(next) => {
            if (!next) setEditing(null);
          }}
          mode="edit"
          item={{
            achievement_category_id: editing.id,
            name: editing.name,
            description: editing.description,
            icon: editing.icon,
            display_order: editing.order,
            active: editing.active,
          }}
          formAction={updateAction}
          actionState={updateState}
        />
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(next) => {
          if (!next) setRemoving(null);
        }}
        tone="destructive"
        title={t("confirm.title", { name: removing?.name ?? "" })}
        description={t("confirm.body")}
        confirmLabel={t("confirm.action")}
        onConfirm={confirmRemove}
      />
    </>
  );
}
