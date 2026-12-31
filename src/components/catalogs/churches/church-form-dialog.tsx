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
  createChurchAction,
  updateChurchAction,
  type ChurchActionState,
} from "@/lib/catalogs/churches/actions";
import type { AdminChurch } from "@/lib/catalogs/churches/types";
import type { AdminDistrict } from "@/lib/catalogs/districts/types";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import { toCatalogTranslations } from "@/lib/catalogs/translations";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type ChurchFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  church?: AdminChurch | null;
  districts: AdminDistrict[];
  /** District preselected when the dialog opens from a column «+». */
  presetDistrictId?: number | null;
  /** Runs after a successful save (the page refreshes its data). */
  onSaved?: () => void;
};

const initialState: ChurchActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function ChurchFormDialog({
  open,
  onOpenChange,
  mode,
  church,
  districts,
  presetDistrictId,
  onSaved,
}: ChurchFormDialogProps) {
  const t = useTranslations("catalogs.entities.churches");
  const tCatalogs = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const entity = t("singular");

  const action = mode === "create" ? createChurchAction : updateChurchAction;
  const { state, formAction, values, discard } = useRetainedActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);
  const [districtId, setDistrictId] = useState("");

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; church: typeof church; presetDistrictId: typeof presetDistrictId } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.church !== church || syncedFor.presetDistrictId !== presetDistrictId) {
    setSyncedFor({ open, church, presetDistrictId });
    if (open) {
      discard();
      setTranslations(toCatalogTranslations(church?.translations));
      setDistrictId(
        church?.district_id ? String(church.district_id) : presetDistrictId ? String(presetDistrictId) : "",
      );
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "churches",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
      onSaved?.();
    },
  });

  const title =
    mode === "create"
      ? tCatalogs("actions.create", { entity })
      : tCatalogs("actions.edit", { entity: church?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && church ? (
            <input type="hidden" name="church_id" value={church.church_id} />
          ) : null}
          <input type="hidden" name="district_id" value={districtId} />

          <TranslationsTabsField
            esContent={
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="church-name">{tFields("name")}</Label>
                    <Input
                      id="church-name"
                      name="name"
                      defaultValue={retainedValue(values, "name", church?.name ?? "")}
                      required
                      maxLength={50}
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="church-district">{tFields("district")}</Label>
                    <Select value={districtId} onValueChange={setDistrictId} required>
                      <SelectTrigger id="church-district" className="w-full">
                        <SelectValue placeholder={tFields("district")} />
                      </SelectTrigger>
                      <SelectContent>
                        {districts.map((district) => (
                          <SelectItem key={district.district_id} value={String(district.district_id)}>
                            {district.name}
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
