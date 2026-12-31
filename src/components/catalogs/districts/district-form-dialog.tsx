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
  createDistrictAction,
  updateDistrictAction,
  type DistrictActionState,
} from "@/lib/catalogs/districts/actions";
import type { AdminDistrict } from "@/lib/catalogs/districts/types";
import { toCatalogTranslations } from "@/lib/catalogs/translations";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import type { AdminLocalField } from "@/lib/catalogs/local-fields/types";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type DistrictFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  district?: AdminDistrict | null;
  localFields: AdminLocalField[];
  /** Local field preselected when the dialog opens from a column «+». */
  presetLocalFieldId?: number | null;
  /** Runs after a successful save (the page refreshes its data). */
  onSaved?: () => void;
};

const initialState: DistrictActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function DistrictFormDialog({
  open,
  onOpenChange,
  mode,
  district,
  localFields,
  presetLocalFieldId,
  onSaved,
}: DistrictFormDialogProps) {
  const t = useTranslations("catalogs.entities.districts");
  const tCatalogs = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const entity = t("singular");

  const action = mode === "create" ? createDistrictAction : updateDistrictAction;
  const { state, formAction, values, discard } = useRetainedActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);
  const [localFieldId, setLocalFieldId] = useState("");

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; district: typeof district; presetLocalFieldId: typeof presetLocalFieldId } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.district !== district || syncedFor.presetLocalFieldId !== presetLocalFieldId) {
    setSyncedFor({ open, district, presetLocalFieldId });
    if (open) {
      discard();
      setTranslations(toCatalogTranslations(district?.translations));
      setLocalFieldId(
        district?.local_field_id
          ? String(district.local_field_id)
          : presetLocalFieldId
            ? String(presetLocalFieldId)
            : "",
      );
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "districts",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
      onSaved?.();
    },
  });

  const title =
    mode === "create"
      ? tCatalogs("actions.create", { entity })
      : tCatalogs("actions.edit", { entity: district?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && district ? (
            <input type="hidden" name="district_id" value={district.district_id} />
          ) : null}
          <input type="hidden" name="local_field_id" value={localFieldId} />

          <TranslationsTabsField
            esContent={
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="district-name">{tFields("name")}</Label>
                    <Input
                      id="district-name"
                      name="name"
                      defaultValue={retainedValue(values, "name", district?.name ?? "")}
                      required
                      maxLength={50}
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="district-local-field">{tFields("local_field")}</Label>
                    <Select value={localFieldId} onValueChange={setLocalFieldId} required>
                      <SelectTrigger id="district-local-field" className="w-full">
                        <SelectValue placeholder={tFields("local_field")} />
                      </SelectTrigger>
                      <SelectContent>
                        {localFields.map((localField) => (
                          <SelectItem
                            key={localField.local_field_id}
                            value={String(localField.local_field_id)}
                          >
                            {localField.name}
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
