"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import type { Control, FieldErrors, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  FormModalBody,
  FormModalFooter,
  FormModalSteps,
  useFormModal,
} from "@/components/shared/form-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createInventoryItem,
  updateInventoryItem,
  DEFAULT_INVENTORY_CONDITION,
  INVENTORY_CONDITIONS,
} from "@/lib/api/inventory";
import type {
  CreateInventoryPayload,
  InventoryItem,
  InventoryCategory,
  InstanceType,
  UpdateInventoryPayload,
} from "@/lib/api/inventory";
import { describeInventoryError } from "@/lib/inventory/errors";

// ─── Schema factory ───────────────────────────────────────────────────────────

const MAX_SERIAL_NUMBER = 100;
const MAX_LOCATION = 150;
const MAX_ASSIGNED_TO = 150;
const MAX_NOTES = 2000;

/** Money: optional, >= 0, at most 2 decimals. Kept as a string while editing. */
const MONEY_PATTERN = /^-?\d+(\.\d{1,2})?$/;

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** A new item needs at least one piece; an existing one can run out. */
function buildSchema(t: ReturnType<typeof useTranslations<"inventory.validation">>, isEdit: boolean) {
  return z.object({
    name: z
      .string()
      .min(3, t("name_min", { min: 3 }))
      .max(100, t("name_max", { max: 100 })),
    description: z.string().max(500, t("description_max", { max: 500 })).optional(),
    inventory_category_id: z.coerce
      .number()
      .int()
      .positive(t("category_required")),
    amount: z.coerce.number().int().min(isEdit ? 0 : 1, t(isEdit ? "amount_min" : "amount_min_create")),
    condition: z.enum(INVENTORY_CONDITIONS),
    serial_number: z
      .string()
      .trim()
      .max(MAX_SERIAL_NUMBER, t("serial_number_max", { max: MAX_SERIAL_NUMBER })),
    purchase_date: z
      .string()
      .trim()
      .refine((v) => v === "" || isValidCalendarDate(v), t("purchase_date_invalid")),
    estimated_value: z
      .string()
      .trim()
      .superRefine((v, ctx) => {
        if (v === "") return;
        if (!MONEY_PATTERN.test(v)) {
          ctx.addIssue({ code: "custom", message: t("estimated_value_invalid") });
        } else if (Number(v) < 0) {
          ctx.addIssue({ code: "custom", message: t("estimated_value_min") });
        }
      }),
    location: z.string().trim().max(MAX_LOCATION, t("location_max", { max: MAX_LOCATION })),
    assigned_to: z
      .string()
      .trim()
      .max(MAX_ASSIGNED_TO, t("assigned_to_max", { max: MAX_ASSIGNED_TO })),
    notes: z.string().trim().max(MAX_NOTES, t("notes_max", { max: MAX_NOTES })),
  });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

// ─── Steps ────────────────────────────────────────────────────────────────────

type Step = "main" | "details";

const MAIN_FIELDS = [
  "name",
  "description",
  "inventory_category_id",
  "amount",
  "condition",
] as const satisfies readonly (keyof FormValues)[];

const DETAIL_FIELDS = [
  "serial_number",
  "purchase_date",
  "estimated_value",
  "location",
  "assigned_to",
  "notes",
] as const satisfies readonly (keyof FormValues)[];

function emptyValues(categoryId: number): FormValues {
  return {
    name: "",
    description: "",
    inventory_category_id: categoryId,
    amount: 1,
    condition: DEFAULT_INVENTORY_CONDITION,
    serial_number: "",
    purchase_date: "",
    estimated_value: "",
    location: "",
    assigned_to: "",
    notes: "",
  };
}

function valuesFromItem(item: InventoryItem): FormValues {
  return {
    name: item.name,
    description: item.description ?? "",
    inventory_category_id: item.inventory_category_id,
    amount: item.amount,
    condition: item.condition ?? DEFAULT_INVENTORY_CONDITION,
    serial_number: item.serial_number ?? "",
    purchase_date: item.purchase_date?.slice(0, 10) ?? "",
    estimated_value:
      item.estimated_value === null || item.estimated_value === undefined
        ? ""
        : String(item.estimated_value),
    location: item.location ?? "",
    assigned_to: item.assigned_to ?? "",
    notes: item.notes ?? "",
  };
}

/** Empty string -> null, so a cleared field can be sent as `null` on edit. */
function textOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function moneyOrNull(value: string): number | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : Number(trimmed);
}

/** Extended fields for PATCH: cleared values are sent as `null`. */
function buildUpdateExtendedFields(values: FormValues): UpdateInventoryPayload {
  return {
    condition: values.condition,
    serial_number: textOrNull(values.serial_number),
    purchase_date: textOrNull(values.purchase_date),
    estimated_value: moneyOrNull(values.estimated_value),
    location: textOrNull(values.location),
    assigned_to: textOrNull(values.assigned_to),
    notes: textOrNull(values.notes),
  };
}

/** Extended fields for POST: empty values are omitted. */
function buildCreateExtendedFields(
  values: FormValues,
): Pick<
  CreateInventoryPayload,
  | "condition"
  | "serial_number"
  | "purchase_date"
  | "estimated_value"
  | "location"
  | "assigned_to"
  | "notes"
> {
  const serial = textOrNull(values.serial_number);
  const purchaseDate = textOrNull(values.purchase_date);
  const estimatedValue = moneyOrNull(values.estimated_value);
  const location = textOrNull(values.location);
  const assignedTo = textOrNull(values.assigned_to);
  const notes = textOrNull(values.notes);

  return {
    condition: values.condition,
    ...(serial !== null && { serial_number: serial }),
    ...(purchaseDate !== null && { purchase_date: purchaseDate }),
    ...(estimatedValue !== null && { estimated_value: estimatedValue }),
    ...(location !== null && { location }),
    ...(assignedTo !== null && { assigned_to: assignedTo }),
    ...(notes !== null && { notes }),
  };
}

// ─── Text field helper ────────────────────────────────────────────────────────

interface DetailTextFieldProps {
  control: Control<FormValues>;
  name: "serial_number" | "purchase_date" | "estimated_value" | "location" | "assigned_to";
  label: string;
  placeholder?: string;
  type?: "text" | "date" | "number";
  /** Short help under the field (e.g. the value is per piece). */
  hint?: string;
  className?: string;
}

function DetailTextField({
  control,
  name,
  label,
  placeholder,
  type = "text",
  hint,
  className,
}: DetailTextFieldProps) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              type={type}
              placeholder={placeholder}
              {...(type === "number" ? { min: 0, step: "0.01", inputMode: "decimal" } : {})}
              {...field}
            />
          </FormControl>
          {hint ? <FormDescription>{hint}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface InventoryItemFormProps {
  /** Club section id: the inventory API calls it `clubId`. */
  clubId: number;
  instanceType: InstanceType;
  /** Name of the section the new item goes to (club type name). */
  sectionName?: string;
  categories: InventoryCategory[];
  item?: InventoryItem | null;
  /** Where Cancel / save return to when the form is not inside the route modal. */
  listHref: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function InventoryItemForm({
  clubId,
  instanceType,
  sectionName,
  categories,
  item,
  listHref,
}: InventoryItemFormProps) {
  const isEdit = !!item;
  const { close, complete } = useFormModal(listHref);
  const t = useTranslations("inventory");
  const tf = useTranslations("inventory.item.form");
  const tErrors = useTranslations("inventory.club.errors");
  const tVal = useTranslations("inventory.validation");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState<Step>("main");
  const schema = useMemo(() => buildSchema(tVal, isEdit), [tVal, isEdit]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema as z.ZodType<FormValues, FormValues>),
    defaultValues: item
      ? valuesFromItem(item)
      : emptyValues(categories[0]?.inventory_category_id ?? 0),
  });

  const onSubmit: SubmitHandler<FormValues> = async (values) => {
    setIsSubmitting(true);
    try {
      if (isEdit && item) {
        await updateInventoryItem(item.inventory_id, {
          name: values.name,
          description: values.description || undefined,
          inventory_category_id: values.inventory_category_id,
          amount: values.amount,
          ...buildUpdateExtendedFields(values),
        });
        toast.success(tf("updated", { name: values.name }));
      } else {
        await createInventoryItem(clubId, {
          name: values.name,
          description: values.description || undefined,
          inventory_category_id: values.inventory_category_id,
          amount: values.amount,
          ...buildCreateExtendedFields(values),
          instanceType,
        });
        toast.success(tf("created", { name: values.name }));
      }
      complete();
    } catch (err: unknown) {
      toast.error(tErrors(describeInventoryError(err)));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Jump to the step holding the first invalid field so the error is visible.
  const onInvalid = (errors: FieldErrors<FormValues>) => {
    const hasMainError = MAIN_FIELDS.some((name) => errors[name]);
    const hasDetailError = DETAIL_FIELDS.some((name) => errors[name]);
    if (hasMainError) setStep("main");
    else if (hasDetailError) setStep("details");
  };

  const handleNext = async () => {
    const valid = await form.trigger([...MAIN_FIELDS]);
    if (valid) setStep("details");
  };

  const submitLabel = isSubmitting
    ? isEdit
      ? tf("saving")
      : tf("creating")
    : isEdit
      ? tf("save")
      : tf("create");

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
        className="flex min-h-0 flex-1 flex-col"
        noValidate
      >
        <FormModalSteps
          steps={[t("form.step_main"), t("form.step_details")]}
          current={step === "main" ? 0 : 1}
        />
        <FormModalBody stepKey={step} direction={step === "main" ? "back" : "forward"} className="space-y-4">
            {/* Paso 1: datos del ítem (los pasos inactivos permanecen montados para conservar el estado) */}
            <div className="space-y-4" hidden={step !== "main"}>
              {/* Nombre */}
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {tf("name")}{" "}
                      <span aria-hidden="true" className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        aria-required="true"
                        placeholder={t("placeholders.name")}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Descripción */}
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tf("description")}</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={t("placeholders.description")}
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Categoría */}
              <FormField
                control={form.control}
                name="inventory_category_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {tf("category")}{" "}
                      <span aria-hidden="true" className="text-destructive">*</span>
                    </FormLabel>
                    <Select
                      value={String(field.value)}
                      onValueChange={(val) => field.onChange(Number(val))}
                    >
                      <FormControl>
                        <SelectTrigger aria-required="true">
                          <SelectValue placeholder={t("placeholders.selectCategory")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categories.length > 0 ? (
                          categories.map((cat) => (
                            <SelectItem
                              key={cat.inventory_category_id}
                              value={String(cat.inventory_category_id)}
                            >
                              {cat.name}
                            </SelectItem>
                          ))
                        ) : (
                          <SelectItem value="0" disabled>
                            {tf("noCategories")}
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Cantidad */}
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {tf("amount")}{" "}
                      <span aria-hidden="true" className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        aria-required="true"
                        placeholder={t("placeholders.quantity")}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Condición */}
              <FormField
                control={form.control}
                name="condition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("form.condition")}</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {INVENTORY_CONDITIONS.map((condition) => (
                          <SelectItem key={condition} value={condition}>
                            {t(`condition.${condition}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Tipo de instancia (solo al crear, informativo) */}
              {!isEdit && sectionName ? (
                <p className="text-sm text-muted-foreground">
                  {tf.rich("addTo", {
                    section: sectionName,
                    b: (chunks) => <b className="font-medium text-foreground">{chunks}</b>,
                  })}
                </p>
              ) : null}
            </div>

            {/* Paso 2: detalles adicionales (todos opcionales) */}
            <div className="space-y-4" hidden={step !== "details"}>
              <p className="text-sm text-muted-foreground">
                {t("form.step_details_hint")}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <DetailTextField
                  control={form.control}
                  name="serial_number"
                  label={t("form.serial_number")}
                  placeholder={t("placeholders.serial_number")}
                />
                <DetailTextField
                  control={form.control}
                  name="purchase_date"
                  type="date"
                  label={t("form.purchase_date")}
                />
                <DetailTextField
                  control={form.control}
                  name="estimated_value"
                  type="number"
                  label={t("form.estimated_value")}
                  placeholder={t("placeholders.estimated_value")}
                  hint={tf("valueHint")}
                />
                <DetailTextField
                  control={form.control}
                  name="assigned_to"
                  label={t("form.assigned_to")}
                  placeholder={t("placeholders.assigned_to")}
                />
                <DetailTextField
                  control={form.control}
                  name="location"
                  label={t("form.location")}
                  placeholder={t("placeholders.location")}
                  className="sm:col-span-2"
                />
              </div>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("form.notes")}</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={t("placeholders.notes")}
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

        </FormModalBody>
        <FormModalFooter>
              {step === "main" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={close}
                    disabled={isSubmitting}
                  >
                    {tf("cancel")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleNext}
                    disabled={isSubmitting}
                  >
                    {t("form.next")}
                    <ArrowRight className="size-4" />
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep("main")}
                  disabled={isSubmitting}
                >
                  <ArrowLeft className="size-4" />
                  {t("form.back")}
                </Button>
              )}
              <Button type="submit" disabled={isSubmitting}>
                {submitLabel}
              </Button>
            </FormModalFooter>
      </form>
    </Form>
  );
}
