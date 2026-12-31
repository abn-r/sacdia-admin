"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Info, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormModalBody, FormModalFooter, useFormModal } from "@/components/shared/form-modal";
import { FinanceEvidenceField } from "@/components/finances/finance-evidence-field";
import {
  POST_CLOSING_NOTE_MAX,
  createFinance,
  getFinanceCategories,
  getFinanceSummary,
  updateFinance,
  uploadFinanceEvidence,
  type CreateFinancePayload,
  type Finance,
  type FinanceCategory,
} from "@/lib/api/finances";
import { financeAmountToDisplay, financeDisplayToApiAmount } from "@/lib/finances/amount";
import { getClosedPeriodErrorKey, normalizePostClosingNote } from "@/lib/finances/errors";
import { formatFinanceSectionOption, type FinanceClubSection } from "@/lib/finances/club-sections";
import { notifyFinancesChanged } from "@/lib/finances/events";
import { resolveMonthMove } from "@/lib/finances/access";
import { useFinanceDates } from "@/lib/finances/dates";
import { deriveYearMonth } from "@/lib/finances/period";
import { cn } from "@/lib/utils";

/** Messages replace Zod's English defaults ("expected number, received NaN"). */
function buildFormSchema(messages: { amount: string; category: string; date: string }) {
  return z.object({
    year: z.coerce.number().min(2000).max(2100),
    month: z.coerce.number().min(1).max(12),
    amount: z.coerce.number({ error: messages.amount }).int(messages.amount).positive(messages.amount),
    description: z.string().optional(),
    finance_category_id: z.coerce.number({ error: messages.category }).min(1, messages.category),
    finance_date: z.string().min(1, messages.date),
    post_closing_note: z.string().optional(),
    club_section_id: z.coerce.number().optional(),
  });
}

type FormValues = z.infer<ReturnType<typeof buildFormSchema>>;

type Kind = "income" | "expense";

const currentYear = new Date().getFullYear();

export interface TransactionFormProps {
  clubId: number;
  sections: FinanceClubSection[];
  /** Section preselected when creating. */
  defaultSectionId?: number | null;
  /** If provided the form edits this movement. */
  finance?: Finance | null;
  /** Where Cancel / save return to. */
  listHref: string;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function todayLocal(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function TransactionForm({
  clubId,
  sections,
  defaultSectionId,
  finance,
  listHref,
}: TransactionFormProps) {
  const isEdit = !!finance;
  const t = useTranslations("finances");
  const tc = useTranslations("ops.club.finances.form");
  const tn = useTranslations("finances.formNotice");
  const tf = useTranslations("finances.libro");
  const dates = useFinanceDates();
  const { close, complete } = useFormModal(listHref);

  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingEvidenceFiles, setPendingEvidenceFiles] = useState<File[]>([]);
  const [noteRevealed, setNoteRevealed] = useState(false);
  const [kind, setKind] = useState<Kind>(
    finance?.finances_categories?.type === 0 ? "income" : "expense",
  );

  const initialDate = finance?.finance_date ? finance.finance_date.split("T")[0] : todayLocal();
  const initialPeriod = deriveYearMonth(initialDate ?? "") ?? {
    year: currentYear,
    month: new Date().getMonth() + 1,
  };
  const initialSection =
    finance?.club_section_id ?? defaultSectionId ?? sections[0]?.club_section_id ?? undefined;

  const form = useForm<FormValues>({
    resolver: zodResolver(
      buildFormSchema({
        amount: t("validation.amount_invalid"),
        category: t("validation.category_required"),
        date: t("validation.date_required"),
      }) as z.ZodType<FormValues, FormValues>,
    ),
    defaultValues: {
      year: finance?.year ?? initialPeriod.year,
      month: finance?.month ?? initialPeriod.month,
      amount: finance ? financeAmountToDisplay(finance.amount) : undefined,
      description: finance?.description ?? "",
      finance_category_id: finance?.finance_category_id ?? undefined,
      finance_date: initialDate,
      post_closing_note: "",
      club_section_id: initialSection,
    },
  });

  useEffect(() => {
    let cancelled = false;
    getFinanceCategories()
      .then((rows) => {
        if (!cancelled) setCategories(rows);
      })
      .catch(() => {
        if (!cancelled) toast.error(t("toasts.categories_load_failed"));
      })
      .finally(() => {
        if (!cancelled) setLoadingCategories(false);
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => (kind === "income" ? c.type === 0 : c.type === 1)),
    [categories, kind],
  );

  const watchedDate = form.watch("finance_date");
  const watchedSection = form.watch("club_section_id");

  // Month state of the origin and the destination, learned from the month summary (cached).
  const origin = finance ? { year: finance.year, month: finance.month } : null;
  // The month is always the one of the CHOSEN date (create and edit alike).
  const destination = deriveYearMonth(watchedDate ?? "");
  const [monthInfo, setMonthInfo] = useState<Record<string, { closed: boolean; canWriteClosed: boolean }>>({});
  const requested = useRef(new Set<string>());
  const monthKeyOf = (m: { year: number; month: number } | null) => (m ? `${m.year}-${m.month}` : null);
  const originKey = monthKeyOf(origin);
  const destinationKey = monthKeyOf(destination);
  const infoSection = Number(watchedSection) || finance?.club_section_id || undefined;

  useEffect(() => {
    for (const m of [origin, destination]) {
      if (!m) continue;
      const k = `${m.year}-${m.month}|${infoSection ?? ""}`;
      if (requested.current.has(k)) continue;
      requested.current.add(k);
      getFinanceSummary(clubId, m.year, m.month, infoSection)
        .then((summary) =>
          setMonthInfo((prev) => ({
            ...prev,
            [`${m.year}-${m.month}`]: {
              closed: summary.period_closed === true,
              canWriteClosed: summary.viewer?.can_write_closed_period === true,
            },
          })),
        )
        .catch(() => requested.current.delete(k));
    }
    // origin/destination are derived from the keys below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubId, originKey, destinationKey, infoSection]);

  const originInfo = originKey ? monthInfo[originKey] : undefined;
  const destinationInfo = destinationKey ? monthInfo[destinationKey] : undefined;
  const canWriteClosed = (destinationInfo ?? originInfo)?.canWriteClosed === true;
  const originClosed = isEdit ? (originInfo?.closed ?? finance?.period_closed === true) : false;
  const destinationClosed = destinationInfo?.closed === true;
  const move = resolveMonthMove({
    origin,
    destination,
    originClosed,
    destinationClosed,
    canWriteClosed,
  });
  // Any closed month touched needs the note (create: the destination; edit: either side).
  const touchesClosed = isEdit ? originClosed || destinationClosed : destinationClosed;
  const blocked = touchesClosed && !canWriteClosed && (destinationInfo ?? originInfo) !== undefined;
  const noteRequired = noteRevealed || (touchesClosed && canWriteClosed);
  const noteValue = form.watch("post_closing_note") ?? "";
  const moveLabel = (m: { year: number; month: number } | null) =>
    m ? capitalize(dates.monthYear(m.year, m.month)) : "";
  // Mid-sentence ("Se guarda en octubre 2026"): no capital.
  const savesIn = destination ? dates.monthYear(destination.year, destination.month) : "";

  function chooseKind(next: Kind) {
    if (next === kind) return;
    setKind(next);
    const selected = categories.find(
      (c) => c.finance_category_id === form.getValues("finance_category_id"),
    );
    if (selected && (next === "income" ? selected.type !== 0 : selected.type !== 1)) {
      form.setValue("finance_category_id", undefined as unknown as number);
    }
  }

  async function uploadPendingEvidences(financeId: number) {
    for (const file of pendingEvidenceFiles) {
      await uploadFinanceEvidence(financeId, file);
    }
  }

  const onSubmit: SubmitHandler<FormValues> = async (values) => {
    if (blocked) return;
    const rawNote = (values.post_closing_note ?? "").trim();
    const note = normalizePostClosingNote(values.post_closing_note);
    if ((noteRequired || rawNote.length > 0) && !note) {
      form.setError("post_closing_note", { message: t("validation.note_invalid") });
      return;
    }
    setIsSubmitting(true);
    try {
      if (isEdit && finance) {
        await updateFinance(finance.finance_id, {
          amount: financeDisplayToApiAmount(values.amount),
          description: values.description,
          finance_category_id: values.finance_category_id,
          finance_date: values.finance_date,
          ...(note ? { post_closing_note: note } : {}),
        });
        if (pendingEvidenceFiles.length > 0) await uploadPendingEvidences(finance.finance_id);
        toast.success(t("toasts.transaction_updated"));
      } else {
        const section = sections.find((s) => s.club_section_id === values.club_section_id);
        if (!values.club_section_id || !section) {
          toast.error(t("validation.section_required"));
          return;
        }
        const payload: CreateFinancePayload = {
          year: values.year,
          month: values.month,
          amount: financeDisplayToApiAmount(values.amount),
          description: values.description,
          club_type_id: section.club_type_id,
          finance_category_id: values.finance_category_id,
          finance_date: values.finance_date,
          club_section_id: values.club_section_id,
          ...(note ? { post_closing_note: note } : {}),
        };
        const created = await createFinance(clubId, payload);
        if (pendingEvidenceFiles.length > 0) await uploadPendingEvidences(created.finance_id);
        toast.success(t("toasts.transaction_created"));
      }
      notifyFinancesChanged();
      complete();
    } catch (err: unknown) {
      const closedKey = getClosedPeriodErrorKey(err);
      if (closedKey === "closed_note_required") {
        setNoteRevealed(true);
        form.setError("post_closing_note", { message: t("validation.note_invalid") });
      }
      toast.error(
        closedKey
          ? t(`errors.${closedKey}`)
          : err instanceof Error
            ? err.message
            : pendingEvidenceFiles.length > 0
              ? t("errors.upload_evidence_failed")
              : isEdit
                ? t("errors.update_transaction_failed")
                : t("errors.create_transaction_failed"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const required = (
    <span aria-hidden="true" className="ml-0.5 text-destructive">
      *
    </span>
  );

  const noteLead = move.moving && move.closed ? tf("noteLeadMove") : tf("noteLeadClosed");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex min-h-0 flex-1 flex-col">
        <FormModalBody className="space-y-4">
          {move.moving ? (
            <p
              role="status"
              data-testid="month-move-notice"
              className="flex items-start gap-2 rounded-lg bg-primary/10 px-3 py-2.5 text-sm"
            >
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>
                {tn("monthMove", { from: moveLabel(origin), to: moveLabel(destination) })}
              </span>
            </p>
          ) : null}

          {blocked ? (
            <div
              role="alert"
              data-testid="closed-blocked"
              className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm"
            >
              <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span>
                <b className="font-semibold">{tn("blockedTitle")}</b> {tn("blockedClosed")}
              </span>
            </div>
          ) : null}

          {noteRequired ? (
            <FormField
              control={form.control}
              name="post_closing_note"
              render={({ field }) => (
                <FormItem
                  data-testid="closing-note-block"
                  className="space-y-2 rounded-lg bg-warning/10 px-3 py-3"
                >
                  <p className="flex items-start gap-2 text-sm">
                    <Lock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                    <span>
                      <b className="font-semibold">{noteLead}</b> {tf("noteTail")}
                    </span>
                  </p>
                  <FormLabel>
                    {t("form.noteLabel")} {required}
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      className="min-h-[72px] resize-none bg-background"
                      maxLength={POST_CLOSING_NOTE_MAX}
                      aria-required="true"
                      {...field}
                    />
                  </FormControl>
                  <p className="flex justify-between gap-3 text-xs text-muted-foreground">
                    <span>{tf("noteHelp")}</span>
                    <span className="shrink-0 tabular-nums" data-testid="note-counter">
                      {tf("counter", { count: noteValue.length, max: POST_CLOSING_NOTE_MAX })}
                    </span>
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          <div className="space-y-1.5">
            <span className="block text-sm font-medium" aria-hidden="true">
              {tf("kindLabel")}
            </span>
            <div
              role="radiogroup"
              aria-label={tc("kindLabel")}
              className="inline-flex w-fit gap-1 rounded-lg bg-muted p-1"
            >
              {(["income", "expense"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={kind === value}
                  onClick={() => chooseKind(value)}
                  className={cn(
                    "h-8 rounded-md px-4 font-medium text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    kind === value
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {value === "income" ? tc("income") : tc("expense")}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("form.amountLabel")} {required}
                  </FormLabel>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
                    >
                      $
                    </span>
                    <FormControl>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        step="1"
                        placeholder="0"
                        aria-required="true"
                        className="pl-7 tabular-nums"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                  </div>
                  <p className="text-xs text-muted-foreground">{tf("amountHelp")}</p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="finance_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("form.dateLabel")} {required}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      aria-required="true"
                      {...field}
                      onChange={(event) => {
                        field.onChange(event);
                        // Year and month always follow the chosen date.
                        const derived = deriveYearMonth(event.target.value);
                        if (derived) {
                          form.setValue("year", derived.year);
                          form.setValue("month", derived.month);
                        }
                      }}
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">{tf("dateHelp")}</p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="finance_category_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("form.categoryLabel")} {required}
                  </FormLabel>
                  <Select
                    value={field.value?.toString() ?? ""}
                    onValueChange={(v) => field.onChange(Number(v))}
                    disabled={loadingCategories}
                  >
                    <FormControl>
                      <SelectTrigger aria-required="true" className="w-full">
                        <SelectValue
                          placeholder={
                            loadingCategories ? t("form.categoryLoading") : t("form.categoryPlaceholder")
                          }
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {visibleCategories.map((cat) => (
                        <SelectItem key={cat.finance_category_id} value={cat.finance_category_id.toString()}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{tf("categoryHelp")}</p>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isEdit ? (
              <div className="space-y-2">
                <span className="text-sm font-medium">{t("form.sectionLabel")}</span>
                <p
                  data-testid="section-readonly"
                  className="flex h-9 items-center rounded-lg bg-muted px-3 text-sm"
                >
                  {sections.find((s) => s.club_section_id === finance?.club_section_id)
                    ? formatFinanceSectionOption(
                        sections.find((s) => s.club_section_id === finance?.club_section_id)!,
                      )
                    : "—"}
                </p>
                <p className="text-xs text-muted-foreground">{tf("sectionReadOnly")}</p>
              </div>
            ) : (
              <FormField
                control={form.control}
                name="club_section_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("form.sectionLabel")} {required}
                    </FormLabel>
                    <Select
                      value={field.value?.toString() ?? ""}
                      onValueChange={(v) => field.onChange(Number(v))}
                      disabled={sections.length <= 1}
                    >
                      <FormControl>
                        <SelectTrigger aria-required="true" className="w-full">
                          <SelectValue placeholder={t("form.sectionPlaceholder")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {sections.length > 0 ? (
                          sections.map((s) => (
                            <SelectItem key={s.club_section_id} value={s.club_section_id.toString()}>
                              {formatFinanceSectionOption(s)}
                            </SelectItem>
                          ))
                        ) : (
                          <SelectItem value="0" disabled>
                            {t("form.sectionEmpty")}
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tf("descriptionLabel")}</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder={t("form.descriptionPlaceholder")}
                    className="min-h-[72px] resize-none"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FinanceEvidenceField
            existingEvidences={finance?.evidences ?? []}
            pendingFiles={pendingEvidenceFiles}
            onPendingFilesChange={setPendingEvidenceFiles}
            disabled={isSubmitting}
          />
        </FormModalBody>

        <FormModalFooter hint={savesIn ? tf("savesIn", { month: savesIn }) : undefined}>
          <Button type="button" variant="outline" onClick={close} disabled={isSubmitting}>
            {t("form.cancelButton")}
          </Button>
          <Button loading={isSubmitting} type="submit" disabled={loadingCategories || blocked}>
            {isEdit ? t("form.saveButton") : t("form.createButton")}
          </Button>
        </FormModalFooter>
      </form>
    </Form>
  );
}
