"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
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
  createLocalFieldAction,
  updateLocalFieldAction,
  type LocalFieldActionState,
} from "@/lib/catalogs/local-fields/actions";
import {
  DEFAULT_LOCAL_FIELD_TIMEZONE,
  localFieldTimezoneOptions,
  timezoneReadableName,
} from "@/lib/catalogs/local-fields/timezones";
import type { AdminLocalField } from "@/lib/catalogs/local-fields/types";
import { toCatalogTranslations } from "@/lib/catalogs/translations";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";
import type { AdminUnion } from "@/lib/catalogs/unions/types";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type LocalFieldFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  localField?: AdminLocalField | null;
  unions: AdminUnion[];
  /** Union preselected when the dialog opens from a column «+». */
  presetUnionId?: number | null;
  /** Reactivating a field that has no zone: why the form opened, and saving also reactivates it. */
  reactivateReason?: string | null;
  /** Runs after a successful save (the page refreshes its data). */
  onSaved?: () => void;
};

const initialState: LocalFieldActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

export function LocalFieldFormDialog({
  open,
  onOpenChange,
  mode,
  localField,
  unions,
  presetUnionId,
  reactivateReason,
  onSaved,
}: LocalFieldFormDialogProps) {
  const t = useTranslations("catalogs.entities.local-fields");
  const tCatalogs = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const locale = useLocale();
  const entity = t("singular");

  const action = mode === "create" ? createLocalFieldAction : updateLocalFieldAction;
  const { state, formAction, values, discard } = useRetainedActionState(action, initialState);
  const [translations, setTranslations] = useState<CatalogTranslation[]>([]);
  const [unionId, setUnionId] = useState("");
  const [timezone, setTimezone] = useState(DEFAULT_LOCAL_FIELD_TIMEZONE);

  // Reset the form each time the dialog opens or its record changes while open.
  const [syncedFor, setSyncedFor] = useState<{ open: typeof open; localField: typeof localField; presetUnionId: typeof presetUnionId } | null>(null);
  if (!syncedFor || syncedFor.open !== open || syncedFor.localField !== localField || syncedFor.presetUnionId !== presetUnionId) {
    setSyncedFor({ open, localField, presetUnionId });
    if (open) {
      discard();
      setTranslations(toCatalogTranslations(localField?.translations));
      setUnionId(
        localField?.union_id ? String(localField.union_id) : presetUnionId ? String(presetUnionId) : "",
      );
      // A field without a zone opens with the default so saving fixes it.
      setTimezone(localField?.timezone ?? DEFAULT_LOCAL_FIELD_TIMEZONE);
    }
  }

  useSaveFeedback({
    state,
    mode,
    slug: "local-fields",
    singular: entity,
    onSuccess: () => {
      onOpenChange(false);
      onSaved?.();
    },
  });

  const title =
    mode === "create"
      ? tCatalogs("actions.create", { entity })
      : tCatalogs("actions.edit", { entity: localField?.name ?? entity });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          {mode === "edit" && localField ? (
            <input type="hidden" name="local_field_id" value={localField.local_field_id} />
          ) : null}
          <input type="hidden" name="union_id" value={unionId} />
          {reactivateReason ? <input type="hidden" name="reactivate" value="true" /> : null}
          {reactivateReason ? (
            <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              {reactivateReason}
            </p>
          ) : null}

          <TranslationsTabsField
            esContent={
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="local-field-name">{tFields("name")}</Label>
                    <Input
                      id="local-field-name"
                      name="name"
                      defaultValue={retainedValue(values, "name", localField?.name ?? "")}
                      required
                      maxLength={50}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="local-field-abbreviation">{tFields("abbreviation")}</Label>
                    <Input
                      id="local-field-abbreviation"
                      name="abbreviation"
                      defaultValue={retainedValue(values, "abbreviation", localField?.abbreviation ?? "")}
                      required
                      maxLength={8}
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="local-field-union">{tFields("union")}</Label>
                    <Select value={unionId} onValueChange={setUnionId} required>
                      <SelectTrigger id="local-field-union" className="w-full">
                        <SelectValue placeholder={tFields("union")} />
                      </SelectTrigger>
                      <SelectContent>
                        {unions.map((union) => (
                          <SelectItem key={union.union_id} value={String(union.union_id)}>
                            {union.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="local-field-timezone">{tFields("timezone")}</Label>
                    <input type="hidden" name="timezone" value={timezone} />
                    <Select value={timezone} onValueChange={setTimezone} required>
                      <SelectTrigger id="local-field-timezone" className="w-full">
                        <SelectValue placeholder={tFields("timezone")}>
                          {timezone ? timezoneReadableName(timezone, locale) : null}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {localFieldTimezoneOptions(localField?.timezone).map((zone) => (
                          <SelectItem key={zone} value={zone}>
                            <span>{timezoneReadableName(zone, locale)}</span>
                            <span className="text-xs text-muted-foreground">{zone}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">{tFields("timezoneHelp")}</p>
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
