"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Plus, Pencil, Check, AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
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
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EntityField } from "@/lib/catalogs/entities";
import type { CatalogItem } from "@/lib/catalogs/service";
import { showAppAlert } from "@/lib/ui/app-alerts";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

function SubmitButton({ isEdit, createLabel }: { isEdit: boolean; createLabel: string }) {
  const { pending } = useFormStatus();
  const t = useTranslations("catalogs.crudPage");
  return (
    <Button loading={pending} type="submit" variant="default">
      {pending ? t("saving") : (
        <>
          {isEdit ? <Check className="size-4" /> : <Plus className="size-4" />}
          {isEdit ? t("saveChanges") : createLabel}
        </>
      )}
    </Button>
  );
}

type SelectOption = { label: string; value: number };

type CatalogDialogActionState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

interface CatalogFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  singularTitle?: string;
  /** Text of the create button («Crear año eclesiástico»). */
  createLabel?: string;
  description?: string;
  fields: EntityField[];
  initialValues?: CatalogItem | null;
  selectOptions?: Record<string, SelectOption[]>;
  formAction: (
    prevState: CatalogDialogActionState,
    formData: FormData,
  ) => Promise<CatalogDialogActionState>;
}

export function CatalogFormDialog({
  open,
  onOpenChange,
  title,
  singularTitle,
  createLabel,
  description,
  fields,
  initialValues,
  selectOptions = {},
  formAction,
}: CatalogFormDialogProps) {
  const t = useTranslations("catalogs");
  const isEdit = !!initialValues;
  const [state, action] = useActionState<CatalogDialogActionState, FormData>(
    formAction,
    {},
  );
  const fieldErrors = state.fieldErrors ?? {};
  const ariaInvalid = (name: string) =>
    fieldErrors[name] ? true : undefined;
  const describedBy = (name: string) =>
    fieldErrors[name] ? `catalog-${name}-error` : undefined;
  const renderError = (name: string) =>
    fieldErrors[name] ? (
      <p
        id={`catalog-${name}-error`}
        role="alert"
        className="text-xs text-destructive"
      >
        {fieldErrors[name]}
      </p>
    ) : null;
  const [checkboxValues, setCheckboxValues] = useState<Record<string, boolean>>({});
  const initialCheckboxValues = fields.reduce<Record<string, boolean>>((acc, field) => {
    if (field.type === "checkbox") {
      acc[field.name] = initialValues?.[field.name] === true || initialValues?.[field.name] === undefined;
    }
    return acc;
  }, {});

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setCheckboxValues({});
    }
    onOpenChange(nextOpen);
  };

  useEffect(() => {
    if (!state.error) return;

    showAppAlert({
      type: "error",
      title: "No se pudo guardar",
      description: state.error,
    });
  }, [state.error]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            <span className="flex items-center gap-2">
              {isEdit
                ? <Pencil className="size-5 text-muted-foreground" />
                : <Plus className="size-5 text-muted-foreground" />
              }
              {singularTitle
                ? (isEdit ? `Editar ${singularTitle}` : `Crear ${singularTitle}`)
                : title
              }
            </span>
          </DialogTitle>
          <DialogDescription>
            {description ?? (isEdit ? "Modifica los campos necesarios" : "Completa los campos requeridos")}
          </DialogDescription>
        </DialogHeader>

        <form action={action} onSubmit={keepValuesOnSubmit(action)} className="space-y-5">
          {state.error && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2.5 flex items-start gap-2">
              <AlertCircle className="size-4 text-destructive mt-0.5 shrink-0" />
              <span className="text-sm text-destructive">{state.error}</span>
            </div>
          )}

          {fields.map((field) => {
            const defaultValue = initialValues?.[field.name];

            if (field.type === "checkbox") {
              return (
                <div key={field.name} className="flex items-center gap-2">
                  <input
                    type="hidden"
                    name={field.name}
                    value={(checkboxValues[field.name] ?? initialCheckboxValues[field.name]) ? "on" : ""}
                  />
                  <Checkbox
                    id={field.name}
                    checked={checkboxValues[field.name] ?? initialCheckboxValues[field.name]}
                    onCheckedChange={(checked) =>
                      setCheckboxValues((prev) => ({ ...prev, [field.name]: !!checked }))
                    }
                  />
                  <Label htmlFor={field.name}>{t(field.label as Parameters<typeof t>[0])}</Label>
                </div>
              );
            }

            if (field.type === "select") {
              const options = selectOptions[field.optionsEntityKey ?? ""] ?? [];
              // Filter out entries with null/undefined/NaN values to prevent duplicate key warnings
              const validOptions = options.filter(
                (opt) => opt.value != null && Number.isFinite(opt.value) && opt.value > 0,
              );
              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor={field.name} className="text-sm font-medium">
                    {t(field.label as Parameters<typeof t>[0])}
                    {field.required && <span className="text-destructive/70 ml-0.5">*</span>}
                  </Label>
                  <Select
                    name={field.name}
                    defaultValue={defaultValue != null && String(defaultValue) !== "0" ? String(defaultValue) : undefined}
                    required={field.required}
                  >
                    <SelectTrigger
                      id={field.name}
                      className="w-full"
                      aria-invalid={ariaInvalid(field.name)}
                      aria-describedby={describedBy(field.name)}
                    >
                      <SelectValue placeholder={t("crudPage.selectPlaceholder", {
                          field: t(field.label as Parameters<typeof t>[0]).toLowerCase(),
                        })} />
                    </SelectTrigger>
                    <SelectContent>
                      {validOptions.map((opt, idx) => (
                        <SelectItem key={`${opt.value}-${idx}`} value={String(opt.value)}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {renderError(field.name)}
                </div>
              );
            }

            if (field.type === "textarea") {
              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor={field.name} className="text-sm font-medium">
                    {t(field.label as Parameters<typeof t>[0])}
                    {field.required && <span className="text-destructive/70 ml-0.5">*</span>}
                  </Label>
                  <Textarea
                    id={field.name}
                    name={field.name}
                    defaultValue={typeof defaultValue === "string" ? defaultValue : ""}
                    placeholder={field.placeholder}
                    required={field.required}
                    rows={3}
                    className="min-h-[80px] resize-none"
                    aria-invalid={ariaInvalid(field.name)}
                    aria-describedby={describedBy(field.name)}
                  />
                  {renderError(field.name)}
                </div>
              );
            }

            return (
              <div key={field.name} className="space-y-1.5">
                <Label htmlFor={field.name} className="text-sm font-medium">
                  {t(field.label as Parameters<typeof t>[0])}
                  {field.required && <span className="text-destructive/70 ml-0.5">*</span>}
                </Label>
                <Input
                  id={field.name}
                  name={field.name}
                  type={field.type === "date" ? "date" : field.type === "number" ? "number" : "text"}
                  defaultValue={
                    defaultValue == null
                      ? ""
                      : field.type === "date"
                        ? String(defaultValue).slice(0, 10)
                        : String(defaultValue)
                  }
                  placeholder={field.placeholder}
                  required={field.required}
                  aria-invalid={ariaInvalid(field.name)}
                  aria-describedby={describedBy(field.name)}
                />
                {renderError(field.name)}
              </div>
            );
          })}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <SubmitButton
              isEdit={isEdit}
              createLabel={createLabel ?? t("crudPage.create")}
            />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
