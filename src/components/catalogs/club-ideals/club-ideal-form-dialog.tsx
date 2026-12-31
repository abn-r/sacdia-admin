"use client";

import { useState } from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { useSaveFeedback } from "@/components/catalogs/shared/use-save-feedback";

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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createClubIdealAction,
  updateClubIdealAction,
  type ClubIdealActionState,
} from "@/lib/catalogs/club-ideals/actions";
import type { AdminClubIdealRow } from "@/lib/catalogs/club-ideals/types";
import type { AdminClubType } from "@/lib/catalogs/club-types/types";

import { toCatalogTranslations } from "@/lib/catalogs/translations";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type ClubIdealFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  clubIdeal?: AdminClubIdealRow | null;
  clubTypes: AdminClubType[];
};

const initialState: ClubIdealActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function ClubIdealFormDialog({
  open,
  onOpenChange,
  mode,
  clubIdeal,
  clubTypes,
}: ClubIdealFormDialogProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const entity = t("entities.club-ideals.singular");

  const action = mode === "create" ? createClubIdealAction : updateClubIdealAction;
  const [state, formAction] = useActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);
  const [clubTypeId, setClubTypeId] = useState("");

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; clubIdeal: typeof clubIdeal } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.clubIdeal !== clubIdeal) {
    setSyncedFor({ open, clubIdeal });
    if (open) {
      setTranslations(toCatalogTranslations(clubIdeal?.translations));
      setClubTypeId(clubIdeal?.club_type_id ? String(clubIdeal.club_type_id) : "");
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "club-ideals",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
    },
  });

  const title =
    mode === "create"
      ? t("actions.create", { entity })
      : t("actions.edit", { entity: clubIdeal?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("entities.club-ideals.description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && clubIdeal ? (
            <input type="hidden" name="club_ideal_id" value={clubIdeal.club_ideal_id} />
          ) : (
            <input type="hidden" name="club_type_id" value={clubTypeId} />
          )}

          {mode === "edit" ? <input type="hidden" name="translations_loaded" value="1" /> : null}
          <TranslationsTabsField
            esContent={
              <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="club-ideal-name">{tFields("name")}</Label>
                    <Input
                      id="club-ideal-name"
                      name="name"
                      defaultValue={clubIdeal?.name ?? ""}
                      required
                      maxLength={50}
                    />
                  </div>

                  {mode === "create" ? (
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="club-ideal-club-type">{tFields("club_type")}</Label>
                      <Select value={clubTypeId} onValueChange={setClubTypeId} required>
                        <SelectTrigger id="club-ideal-club-type" className="w-full">
                          <SelectValue placeholder={tFields("club_type")} />
                        </SelectTrigger>
                        <SelectContent>
                          {clubTypes.map((clubType) => (
                            <SelectItem
                              key={clubType.club_type_id}
                              value={String(clubType.club_type_id)}
                            >
                              {clubType.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="space-y-2 sm:col-span-2">
                      <Label>{tFields("club_type")}</Label>
                      <Input value={clubIdeal?.club_type_name ?? ""} disabled />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="club-ideal-order">{tFields("ideal_order")}</Label>
                    <Input
                      id="club-ideal-order"
                      name="ideal_order"
                      type="number"
                      min="1"
                      defaultValue={clubIdeal?.ideal_order ?? 1}
                      required
                    />
                  </div>


                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="club-ideal-text">{tFields("ideal")}</Label>
                    <Textarea
                      id="club-ideal-text"
                      name="ideal"
                      defaultValue={clubIdeal?.ideal ?? ""}
                      rows={4}
                    />
                  </div>
                </div>
            }
            translations={translations}
            onTranslationsChange={setTranslations}
            legacyFieldNames
            layout="grid"
            includeDescription={{ key: "ideal", label: tFields("ideal"), multiline: true }}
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
