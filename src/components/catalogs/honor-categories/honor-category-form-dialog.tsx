"use client";

import { useState } from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { useSaveFeedback } from "@/components/catalogs/shared/use-save-feedback";

import { TranslationsTabsField } from "@/components/forms/translations-tabs-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import { Textarea } from "@/components/ui/textarea";
import {
  createHonorCategoryAction,
  updateHonorCategoryAction,
  type HonorCategoryActionState,
} from "@/lib/catalogs/honor-categories/actions";
import type { AdminHonorCategoryRow } from "@/lib/catalogs/honor-categories/types";
import { toCatalogTranslations } from "@/lib/catalogs/translations";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type HonorCategoryFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  category?: AdminHonorCategoryRow | null;
};

const initialState: HonorCategoryActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function HonorCategoryFormDialog({
  open,
  onOpenChange,
  mode,
  category,
}: HonorCategoryFormDialogProps) {
  const t = useTranslations("catalogs.entities.honor-categories");
  const tCatalogs = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const entity = t("singular");

  const action = mode === "create" ? createHonorCategoryAction : updateHonorCategoryAction;
  const [state, formAction] = useActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; category: typeof category } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.category !== category) {
    setSyncedFor({ open, category });
    if (open) {
      setTranslations(toCatalogTranslations(category?.translations));
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "honor-categories",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
    },
  });

  const title =
    mode === "create"
      ? tCatalogs("actions.create", { entity })
      : tCatalogs("actions.edit", { entity: category?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && category ? (
            <input type="hidden" name="honor_category_id" value={category.honor_category_id} />
          ) : null}
          {/* The API deletes every translation on `[]`: only a form that shows them may send it. */}
          {mode === "edit" && category?.translations ? (
            <input type="hidden" name="translations_loaded" value="1" />
          ) : null}

          <TranslationsTabsField
            esContent={
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="honor-category-name">{tFields("name")}</Label>
                    <Input
                      id="honor-category-name"
                      name="name"
                      defaultValue={category?.name ?? ""}
                      required
                      maxLength={100}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="honor-category-description">{tFields("description")}</Label>
                    <Textarea
                      id="honor-category-description"
                      name="description"
                      defaultValue={category?.description ?? ""}
                      className="min-h-[80px] resize-none"
                    />
                  </div>
                </div>
            }
            translations={translations}
            onTranslationsChange={setTranslations}
            legacyFieldNames
            layout="grid"
          />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tCatalogs("deleteDialog.cancel")}
            </Button>
            <SubmitButton
              label={
                mode === "create"
                  ? tCatalogs("actions.create", { entity })
                  : tCatalogs("crudPage.saveChanges")
              }
            />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
