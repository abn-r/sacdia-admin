"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { useSaveFeedback } from "@/components/catalogs/shared/use-save-feedback";

import { TranslationsTabsField } from "@/components/forms/translations-tabs-field";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createUnionAction,
  updateUnionAction,
  type UnionActionState,
} from "@/lib/catalogs/unions/actions";
import type { AdminCountry } from "@/lib/catalogs/countries/types";
import type { AdminDivision } from "@/lib/catalogs/divisions/types";
import { toCatalogTranslations } from "@/lib/catalogs/translations";
import type { AdminUnion } from "@/lib/catalogs/unions/types";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type UnionFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  union?: AdminUnion | null;
  /** Runs after a successful save (the page refreshes its data). */
  onSaved?: () => void;
  countries: AdminCountry[];
  divisions: AdminDivision[];
};

const initialState: UnionActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function UnionFormDialog({
  open,
  onOpenChange,
  mode,
  union,
  countries,
  divisions,
  onSaved,
}: UnionFormDialogProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const entity = t("entities.unions.singular");

  const action = mode === "create" ? createUnionAction : updateUnionAction;
  const { state, formAction, values, discard } = useRetainedActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);
  const [countryId, setCountryId] = useState("");
  const [divisionId, setDivisionId] = useState("");

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; union: typeof union } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.union !== union) {
    setSyncedFor({ open, union });
    if (open) {
      discard();
      setTranslations(toCatalogTranslations(union?.translations));
      setCountryId(union?.country_id ? String(union.country_id) : "");
      setDivisionId(union?.division_id ? String(union.division_id) : "");
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "unions",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
      onSaved?.();
    },
  });

  const title =
    mode === "create"
      ? t("actions.create", { entity })
      : t("actions.edit", { entity: union?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("entities.unions.description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && union ? (
            <input type="hidden" name="union_id" value={union.union_id} />
          ) : null}
          <input type="hidden" name="country_id" value={countryId} />
          <input type="hidden" name="division_id" value={divisionId} />

          <TranslationsTabsField
            esContent={
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="union-name">{tFields("name")}</Label>
                    <Input
                      id="union-name"
                      name="name"
                      defaultValue={retainedValue(values, "name", union?.name ?? "")}
                      required
                      maxLength={50}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="union-abbreviation">{tFields("abbreviation")}</Label>
                    <Input
                      id="union-abbreviation"
                      name="abbreviation"
                      defaultValue={retainedValue(values, "abbreviation", union?.abbreviation ?? "")}
                      required
                      maxLength={8}
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="union-country">{tFields("country")}</Label>
                    <Select value={countryId} onValueChange={setCountryId} required>
                      <SelectTrigger id="union-country" className="w-full">
                        <SelectValue placeholder={tFields("country")} />
                      </SelectTrigger>
                      <SelectContent>
                        {countries.map((country) => (
                          <SelectItem key={country.country_id} value={String(country.country_id)}>
                            {country.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="union-entities.divisions.title">{t("entities.divisions.title")}</Label>
                    <Select value={divisionId} onValueChange={setDivisionId} required>
                      <SelectTrigger id="union-entities.divisions.title" className="w-full">
                        <SelectValue placeholder={t("entities.divisions.title")} />
                      </SelectTrigger>
                      <SelectContent>
                        {divisions.map((division) => (
                          <SelectItem key={division.division_id} value={String(division.division_id)}>
                            {division.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
