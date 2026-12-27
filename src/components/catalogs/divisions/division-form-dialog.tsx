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
import {
  createDivisionAction,
  updateDivisionAction,
  type DivisionActionState,
} from "@/lib/catalogs/divisions/actions";
import type { AdminDivision } from "@/lib/catalogs/divisions/types";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import { toCatalogTranslations } from "@/lib/catalogs/translations";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type DivisionFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  division?: AdminDivision | null;
};

const initialState: DivisionActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function DivisionFormDialog({ open, onOpenChange, mode, division }: DivisionFormDialogProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const entity = t("entities.divisions.singular");

  const action = mode === "create" ? createDivisionAction : updateDivisionAction;
  const [state, formAction] = useActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; division: typeof division } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.division !== division) {
    setSyncedFor({ open, division });
    if (open) {
      setTranslations(toCatalogTranslations(division?.translations));
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "divisions",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
    },
  });

  const title =
    mode === "create"
      ? t("actions.create", { entity })
      : t("actions.edit", { entity: division?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("entities.divisions.description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && division ? (
            <input type="hidden" name="division_id" value={division.division_id} />
          ) : null}

          <TranslationsTabsField
            esContent={
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="division-code">{tFields("code")}</Label>
                    <Input
                      id="division-code"
                      name="code"
                      defaultValue={division?.code ?? ""}
                      required
                      maxLength={50}
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="division-name">{tFields("name")}</Label>
                    <Input
                      id="division-name"
                      name="name"
                      defaultValue={division?.name ?? ""}
                      required
                      maxLength={100}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="division-abbreviation">{tFields("abbreviation")}</Label>
                    <Input
                      id="division-abbreviation"
                      name="abbreviation"
                      defaultValue={division?.abbreviation ?? ""}
                      required
                      maxLength={16}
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
