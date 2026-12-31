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
  createCountryAction,
  updateCountryAction,
  type CountryActionState,
} from "@/lib/catalogs/countries/actions";
import type { AdminCountry } from "@/lib/catalogs/countries/types";

import { toCatalogTranslations } from "@/lib/catalogs/translations";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type CountryFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  country?: AdminCountry | null;
};

const initialState: CountryActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function CountryFormDialog({ open, onOpenChange, mode, country }: CountryFormDialogProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const entity = t("entities.countries.singular");

  const action = mode === "create" ? createCountryAction : updateCountryAction;
  const { state, formAction, values, discard } = useRetainedActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; country: typeof country } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.country !== country) {
    setSyncedFor({ open, country });
    if (open) {
      discard();
      setTranslations(toCatalogTranslations(country?.translations));
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "countries",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
    },
  });

  const title =
    mode === "create"
      ? t("actions.create", { entity })
      : t("actions.edit", { entity: country?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("entities.countries.description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && country ? (
            <input type="hidden" name="country_id" value={country.country_id} />
          ) : null}

          {mode === "edit" ? <input type="hidden" name="translations_loaded" value="1" /> : null}
          <TranslationsTabsField
            esContent={
              <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="country-name">{tFields("name")}</Label>
                    <Input
                      id="country-name"
                      name="name"
                      defaultValue={retainedValue(values, "name", country?.name ?? "")}
                      required
                      maxLength={50}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="country-abbreviation">{tFields("abbreviation")}</Label>
                    <Input
                      id="country-abbreviation"
                      name="abbreviation"
                      defaultValue={retainedValue(values, "abbreviation", country?.abbreviation ?? "")}
                      required
                      maxLength={8}
                      autoComplete="off"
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
