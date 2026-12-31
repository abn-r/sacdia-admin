"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { useSaveFeedback } from "@/components/catalogs/shared/use-save-feedback";

import { retainedValue, useRetainedActionState } from "@/hooks/use-retained-action-state";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TranslationsTabsField } from "@/components/forms/translations-tabs-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createClubTypeAction,
  updateClubTypeAction,
  type ClubTypeActionState,
} from "@/lib/catalogs/club-types/actions";
import type { AdminClubType } from "@/lib/catalogs/club-types/types";

import { toCatalogTranslations } from "@/lib/catalogs/translations";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type ClubTypeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  clubType?: AdminClubType | null;
};

const initialState: ClubTypeActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function ClubTypeFormDialog({
  open,
  onOpenChange,
  mode,
  clubType,
}: ClubTypeFormDialogProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const entity = t("entities.club-types.singular");

  const action = mode === "create" ? createClubTypeAction : updateClubTypeAction;
  const { state, formAction, values, discard } = useRetainedActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; clubType: typeof clubType } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.clubType !== clubType) {
    setSyncedFor({ open, clubType });
    if (open) {
      discard();
      setTranslations(toCatalogTranslations(clubType?.translations));
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "club-types",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
    },
  });

  const title =
    mode === "create"
      ? t("actions.create", { entity })
      : t("actions.edit", { entity: clubType?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("entities.club-types.description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && clubType ? (
            <input type="hidden" name="club_type_id" value={clubType.club_type_id} />
          ) : null}

          {mode === "edit" ? <input type="hidden" name="translations_loaded" value="1" /> : null}
          <TranslationsTabsField
            esContent={
              <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="club-type-name">{tFields("name")}</Label>
                    <Input
                      id="club-type-name"
                      name="name"
                      defaultValue={retainedValue(values, "name", clubType?.name ?? "")}
                      required
                      maxLength={50}
                    />
                  </div>
                </div>
            }
            translations={translations}
            onTranslationsChange={setTranslations}
            legacyFieldNames
            layout="grid"
            includeDescription={false}
          />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("deleteDialog.cancel")}
            </Button>
            <SubmitButton
              label={mode === "create" ? t("actions.create", { entity }) : t("crudPage.saveChanges")}
            />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
