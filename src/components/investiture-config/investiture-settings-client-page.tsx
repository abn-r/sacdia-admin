"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AlertTriangle, CalendarRange, Info, Landmark, MapPin, UserPlus } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ExceptionStatus } from "@/components/shared/exception-status";
import {
  EcclesiasticalYearSelect,
  type EcclesiasticalYear,
} from "@/components/shared/selectors/ecclesiastical-year-select";
import {
  SettingsRow,
  SettingsSaveBar,
  SettingsSection,
} from "@/components/shared/settings-rows";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatCivilDate } from "@/components/investiture-requests/format-date";
import { getInvestitureRequestErrorMessage } from "@/components/investiture-requests/investiture-request-errors";
import {
  removeDistrictPastor,
  updateInvestitureWindow,
  updatePastorQuota,
  type DistrictPastor,
  type DistrictPastorList,
  type InvestitureWindow,
  type PastorQuota,
} from "@/lib/api/investiture-field-config";
import {
  civilDay,
  todayCivil,
  windowDraftError,
  windowPhase,
  windowTransition,
  yearBar,
  type WindowPhase,
} from "@/lib/investiture/window-state";
import { districtNeedsPastor } from "@/lib/configuration/summary-model";
import { LocalFieldPicker } from "@/components/local-field-config/local-field-picker";
import type { LocalFieldOption } from "@/lib/types/materials";
import { AssignPastorDialog } from "./assign-pastor-dialog";

export const INVESTITURE_SETTINGS_PATH = "/dashboard/configuration/investiture";
const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface SettingsLoadError {
  status: number | null;
  message: string;
}

/** One district of the Field with the outcome of loading its pastors. */
export interface DistrictPastorsEntry {
  districtId: number;
  name: string;
  list: DistrictPastorList | null;
  error: SettingsLoadError | null;
}

export interface LocalFieldPickerConfig {
  localFields: LocalFieldOption[];
  label: string;
  placeholder: string;
}

export interface InvestitureSettingsClientPageProps {
  /** Local field being configured; null until a picker-capable role chooses one. */
  localFieldId: number | null;
  /** Year being configured; null when the catalog has no usable year. */
  yearId: number | null;
  years: EcclesiasticalYear[];
  window: InvestitureWindow | null;
  windowError: SettingsLoadError | null;
  districts: DistrictPastorsEntry[];
  districtsError: SettingsLoadError | null;
  quota: PastorQuota | null;
  quotaError: SettingsLoadError | null;
  /**
   * Picker data for union, division and admin roles; null hides the picker.
   * Plain data, not a server-built element: an element created on the server
   * and rendered inside this component's child list trips React's dev key warning.
   */
  localFieldPicker?: LocalFieldPickerConfig | null;
}

const civilPart = civilDay;

function pastorLabel(pastor: DistrictPastor, fallback: string): string {
  return pastor.user_name?.trim() || pastor.email || fallback;
}

function errorKind(error: SettingsLoadError): "forbidden" | "error" {
  return error.status === 403 ? "forbidden" : "error";
}

export function InvestitureSettingsClientPage({
  localFieldId,
  yearId,
  years,
  window: windowView,
  windowError,
  districts,
  districtsError,
  quota,
  quotaError,
  localFieldPicker,
}: InvestitureSettingsClientPageProps) {
  const t = useTranslations("queues.investitures.settings");
  const tYear = useTranslations("investiture_config.settings");
  const router = useRouter();
  const year = years.find((item) => item.ecclesiastical_year_id === yearId) ?? null;

  function handleYearChange(nextYearId: number | null) {
    if (nextYearId === null || nextYearId === yearId) return;
    const params = new URLSearchParams();
    if (localFieldId !== null) params.set("local_field_id", String(localFieldId));
    params.set("year", String(nextYearId));
    router.push(`${INVESTITURE_SETTINGS_PATH}?${params.toString()}`);
  }

  return (
    <div className="@container mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-semibold text-lg tracking-tight">{t("title")}</h2>
          <p className="max-w-prose text-muted-foreground text-sm">{t("description")}</p>
        </div>
        <div className="w-full shrink-0 sm:w-56">
          <EcclesiasticalYearSelect
            value={yearId}
            onChange={handleYearChange}
            years={years}
            activeOnly={false}
            placeholder={tYear("yearPlaceholder")}
          />
        </div>
      </div>

      {localFieldPicker ? (
        <LocalFieldPicker
          currentLocalFieldId={localFieldId}
          localFields={localFieldPicker.localFields}
          label={localFieldPicker.label}
          placeholder={localFieldPicker.placeholder}
        />
      ) : null}

      {localFieldId === null ? (
        <EmptyState
          icon={MapPin}
          title={t("selectField.title")}
          description={t("selectField.description")}
        />
      ) : (
        <div>
          <WindowSection
            // A different Field or year is a different record: restart the form.
            key={`window-${localFieldId}-${yearId}`}
            localFieldId={localFieldId}
            yearId={yearId}
            window={windowView}
            error={windowError}
            yearStart={civilPart(year?.start_date)}
            yearEnd={civilPart(year?.end_date)}
          />
          <div id="pastors" className="scroll-mt-4">
            <PastorsSection
              districts={districts}
              districtsError={districtsError}
              quota={quota}
              quotaError={quotaError}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Window ──────────────────────────────────────────────────────────────────

function phaseSentence(
  t: ReturnType<typeof useTranslations<"investiture_config.settings.window">>,
  phase: WindowPhase,
  end: string | null,
  locale: string,
): string {
  const endText = formatCivilDate(end, locale) ?? "";
  switch (phase.kind) {
    case "before":
      return t("phase.before", { days: phase.opensIn });
    case "open":
      return phase.daysLeft === 0
        ? t("phase.openLastDay", { end: endText })
        : t("phase.open", { end: endText, days: phase.daysLeft });
    case "after":
      return t("phase.after", { end: endText });
    default:
      return t("phase.unset");
  }
}

type WindowFormValues = { start_date: string; end_date: string };

interface WindowSectionProps {
  localFieldId: number;
  yearId: number | null;
  window: InvestitureWindow | null;
  error: SettingsLoadError | null;
  yearStart: string | null;
  yearEnd: string | null;
}

function WindowSection({
  localFieldId,
  yearId,
  window: initial,
  error,
  yearStart,
  yearEnd,
}: WindowSectionProps) {
  const t = useTranslations("investiture_config.settings.window");
  const tSettings = useTranslations("investiture_config.settings");
  const tRoot = useTranslations("investiture_requests");
  const locale = useLocale();
  const router = useRouter();
  const [saved, setSaved] = useState<InvestitureWindow | null>(null);
  const view = saved ?? initial;

  const schema = useMemo(
    () =>
      z
        .object({
          start_date: z.string().regex(CIVIL_DATE, t("required")),
          end_date: z.string().regex(CIVIL_DATE, t("required")),
        })
        .superRefine((value, ctx) => {
          const problem = windowDraftError(
            { start: value.start_date, end: value.end_date },
            { start: yearStart, end: yearEnd },
          );
          if (problem === "outsideYear") {
            for (const field of ["start_date", "end_date"] as const) {
              const day = value[field];
              if ((yearStart && day < yearStart) || (yearEnd && day > yearEnd)) {
                ctx.addIssue({
                  code: "custom",
                  path: [field],
                  message: t("outsideYear", { start: yearStart ?? "", end: yearEnd ?? "" }),
                });
              }
            }
          } else if (problem === "startAfterEnd") {
            ctx.addIssue({ code: "custom", path: ["start_date"], message: t("startAfterEnd") });
          }
        }),
    [t, yearStart, yearEnd],
  );

  const form = useForm<WindowFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      start_date: civilPart(view?.start_date) ?? "",
      end_date: civilPart(view?.end_date) ?? "",
    },
  });
  const { errors, isDirty, isSubmitting } = form.formState;

  const today = useMemo(() => todayCivil(), []);
  const [confirming, setConfirming] = useState<{
    values: WindowFormValues;
    transition: "opens" | "closes";
  } | null>(null);

  const persist = async (values: WindowFormValues) => {
    if (yearId === null) return;
    try {
      const result = await updateInvestitureWindow(localFieldId, yearId, values);
      setSaved(result);
      form.reset({
        start_date: civilPart(result.start_date) ?? values.start_date,
        end_date: civilPart(result.end_date) ?? values.end_date,
      });
      toast.success(t("saved"));
      router.refresh();
    } catch (err) {
      toast.error(getInvestitureRequestErrorMessage(err, tRoot));
    }
  };

  // Saving a window that opens or closes it today asks first; any other save goes straight through.
  const submit = form.handleSubmit(async (values) => {
    const transition = windowTransition(
      { start: civilPart(view?.start_date), end: civilPart(view?.end_date) },
      { start: values.start_date, end: values.end_date },
      today,
    );
    if (transition) {
      setConfirming({ values, transition });
      return;
    }
    await persist(values);
  });

  const phase = windowPhase(civilPart(view?.start_date), civilPart(view?.end_date), today);
  const watched = useWatch({ control: form.control }) as WindowFormValues;
  const draftOk =
    CIVIL_DATE.test(watched.start_date) &&
    CIVIL_DATE.test(watched.end_date) &&
    windowDraftError(
      { start: watched.start_date, end: watched.end_date },
      { start: yearStart, end: yearEnd },
    ) === null;
  const bar =
    yearStart && yearEnd
      ? yearBar(
          { start: yearStart, end: yearEnd },
          draftOk
            ? { start: watched.start_date, end: watched.end_date }
            : view?.start_date && view?.end_date
              ? { start: civilPart(view.start_date) ?? "", end: civilPart(view.end_date) ?? "" }
              : null,
          today,
        )
      : null;

  let body: ReactNode;
  if (yearId === null) {
    body = (
      <EmptyState
        icon={CalendarRange}
        title={tSettings("noYearTitle")}
        description={tSettings("noYearDescription")}
      />
    );
  } else if (error) {
    body = <ErrorState variant="inline" retry kind={errorKind(error)} description={error.message} />;
  } else if (view) {
    const missingDates = !view.start_date || !view.end_date;
    body = (
      <>
        <div className="space-y-3 px-5 py-4 text-sm">
          <p className={phase.kind === "open" ? "font-semibold text-success" : "font-semibold"}>
            {phaseSentence(t, phase, view.end_date, locale)}
          </p>
          {bar && yearStart && yearEnd ? (
            <div aria-hidden="true" className="space-y-1">
              <div className="relative h-2 rounded-full bg-muted">
                <span
                  className="absolute top-0 h-full rounded-full bg-primary-solid"
                  style={{ left: `${bar.windowLeft}%`, width: `${bar.windowWidth}%` }}
                />
                {bar.todayLeft !== null ? (
                  <span
                    className="absolute -top-1 h-4 w-0.5 bg-foreground"
                    style={{ left: `${bar.todayLeft}%` }}
                  />
                ) : null}
              </div>
              <div className="relative flex justify-between text-muted-foreground text-xs">
                <span className={bar.todayLeft !== null && bar.todayLeft < 16 ? "invisible" : undefined}>
                  {formatCivilDate(yearStart, locale)}
                </span>
                {bar.todayLeft !== null ? (
                  <span className="absolute -translate-x-1/2" style={{ left: `${bar.todayLeft}%` }}>
                    {t("today")}
                  </span>
                ) : null}
                <span className={bar.todayLeft !== null && bar.todayLeft > 84 ? "invisible" : undefined}>
                  {formatCivilDate(yearEnd, locale)}
                </span>
              </div>
            </div>
          ) : null}
          {missingDates ? (
            <p className="text-warning">{t("notOperational")}</p>
          ) : null}
          {!view.configured && !missingDates && (
            <p className="mt-1 text-muted-foreground">{t("defaultNotice")}</p>
          )}
          {!view.can_edit && <p className="mt-1 text-muted-foreground">{t("readOnly")}</p>}
        </div>
        {view.can_edit && (
          <>
            <SettingsRow
              label={<Label htmlFor="window-start">{t("startLabel")}</Label>}
              control={
                <DateField id="window-start" yearStart={yearStart} yearEnd={yearEnd}
                  error={errors.start_date?.message} {...form.register("start_date")} />
              }
            />
            <SettingsRow
              label={<Label htmlFor="window-end">{t("endLabel")}</Label>}
              control={
                <DateField id="window-end" yearStart={yearStart} yearEnd={yearEnd}
                  error={errors.end_date?.message} {...form.register("end_date")} />
              }
            />
          </>
        )}
      </>
    );
  } else {
    body = null;
  }

  return (
    <form onSubmit={submit} noValidate>
      <SettingsSection
        title={t("title")}
        description={t("description")}
        className="lg:grid-cols-1 lg:gap-4 @3xl:grid-cols-[200px_minmax(0,1fr)] @3xl:gap-8"
      >
        {body}
      </SettingsSection>
      {view?.can_edit && !error && yearId !== null && (
        <SettingsSaveBar dirty={isDirty} pending={isSubmitting} onSave={() => void submit()} />
      )}
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(next) => {
          if (!next) setConfirming(null);
        }}
        title={t(confirming?.transition === "closes" ? "confirm.closeTitle" : "confirm.openTitle")}
        description={
          confirming
            ? t(confirming.transition === "closes" ? "confirm.closeBody" : "confirm.openBody", {
                end: formatCivilDate(confirming.values.end_date, locale) ?? "",
              })
            : ""
        }
        confirmLabel={t(confirming?.transition === "closes" ? "confirm.closeAction" : "confirm.openAction")}
        onConfirm={async () => {
          if (confirming) await persist(confirming.values);
        }}
      />
    </form>
  );
}

function DateField({
  error,
  yearStart,
  yearEnd,
  ...props
}: React.ComponentProps<typeof Input> & {
  error?: string;
  yearStart: string | null;
  yearEnd: string | null;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Input
        type="date"
        className="w-44"
        min={yearStart ?? undefined}
        max={yearEnd ?? undefined}
        aria-invalid={Boolean(error)}
        {...props}
      />
      {error && (
        <p role="alert" className="max-w-64 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// ─── Pastors ─────────────────────────────────────────────────────────────────

type AssignTarget = { districtId: number; districtName: string; assignedUserIds: string[] };
type PendingRemoval = {
  districtId: number;
  districtName: string;
  pastor: DistrictPastor;
  /** Clubs and waiting requests of the district, when the API says them. */
  clubs: number | null;
  waiting: number | null;
  /** Removing this one leaves nobody authorizing in the district. */
  leavesEmpty: boolean;
};

function PastorsSection({
  districts,
  districtsError,
  quota,
  quotaError,
}: {
  districts: DistrictPastorsEntry[];
  districtsError: SettingsLoadError | null;
  quota: PastorQuota | null;
  quotaError: SettingsLoadError | null;
}) {
  const t = useTranslations("investiture_config.pastors");
  const tq = useTranslations("queues.investitures.settings.pastors");
  const tRoot = useTranslations("investiture_requests");
  const router = useRouter();
  const [assignTarget, setAssignTarget] = useState<AssignTarget | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(null);

  // Fail closed: manage buttons need the quota and the list to have loaded, and each district
  // says by itself (`can_assign`) whether this user may assign there.
  const canManage = quota !== null && quotaError === null && districtsError === null;
  // 403 on the pastor endpoints is not a failure: the Field's pastors are not this user's to see.
  const forbidden =
    districtsError?.status === 403 ||
    (districts.length > 0 && districts.every((district) => district.error?.status === 403));
  const sortedDistricts = [...districts].sort(
    (a, b) =>
      Number(districtNeedsPastor(b.list)) - Number(districtNeedsPastor(a.list)) ||
      a.name.localeCompare(b.name),
  );
  const withoutPastor = sortedDistricts.filter((district) => districtNeedsPastor(district.list));

  async function confirmRemoval() {
    if (!pendingRemoval) return;
    try {
      await removeDistrictPastor(pendingRemoval.districtId, pendingRemoval.pastor.user_id);
    } catch (error) {
      throw new Error(getInvestitureRequestErrorMessage(error, tRoot));
    }
    toast.success(t("removeDialog.removed"));
    router.refresh();
  }

  let districtsBody: ReactNode;
  if (forbidden) {
    districtsBody = (
      <p className="flex items-start gap-2 px-5 py-4 text-muted-foreground text-sm">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        {t("forbiddenQuiet")}
      </p>
    );
  } else if (districtsError) {
    districtsBody = (
      <ErrorState
        variant="inline"
        retry
        kind={errorKind(districtsError)}
        description={districtsError.message}
        className="m-4"
      />
    );
  } else if (districts.length === 0) {
    districtsBody = (
      <EmptyState
        icon={Landmark}
        title={t("noDistrictsTitle")}
        description={t("noDistrictsDescription")}
      />
    );
  } else {
    districtsBody = sortedDistricts.map((district) => (
      <DistrictBlock
        key={district.districtId}
        district={district}
        canManage={canManage}
        onAssign={() =>
          setAssignTarget({
            districtId: district.districtId,
            districtName: district.name,
            assignedUserIds: district.list?.pastors.map((p) => p.user_id) ?? [],
          })
        }
        onRemove={(pastor) =>
          setPendingRemoval({
            districtId: district.districtId,
            districtName: district.name,
            pastor,
            clubs: district.list?.clubs_count ?? null,
            waiting: district.list?.waiting_requests ?? null,
            leavesEmpty:
              pastor.can_authorize &&
              !(district.list?.pastors ?? []).some(
                (other) => other.user_id !== pastor.user_id && other.can_authorize,
              ),
          })
        }
      />
    ));
  }

  return (
    <>
      <SettingsSection
        title={t("title")}
        description={tq("description")}
        className="lg:grid-cols-1 lg:gap-4 @3xl:grid-cols-[200px_minmax(0,1fr)] @3xl:gap-8"
      >
        {withoutPastor.length > 0 ? (
          <p className="flex items-start gap-2 px-5 py-3 text-sm text-warning">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              {t("withoutPastor", {
                count: withoutPastor.length,
                names:
                  withoutPastor.length > 4
                    ? t("andMore", {
                        names: withoutPastor
                          .slice(0, 3)
                          .map((district) => district.name)
                          .join(", "),
                        count: withoutPastor.length - 3,
                      })
                    : withoutPastor.map((district) => district.name).join(", "),
              })}
            </span>
          </p>
        ) : null}
        {quotaError && quotaError.status !== 403 ? (
          <ErrorState
            variant="inline"
            retry
            kind={errorKind(quotaError)}
            description={quotaError.message}
            className="m-4"
          />
        ) : (
          quota && !quotaError && <QuotaRow
            quota={quota}
            busiest={districts.reduce((max, district) => Math.max(max, district.list?.pastors.length ?? 0), 0)}
          />
        )}
        {districtsBody}
      </SettingsSection>

      {assignTarget && (
        <AssignPastorDialog
          open
          onOpenChange={(next) => {
            if (!next) setAssignTarget(null);
          }}
          districtId={assignTarget.districtId}
          districtName={assignTarget.districtName}
          excludeUserIds={assignTarget.assignedUserIds}
          onAssigned={() => router.refresh()}
        />
      )}

      <ConfirmDialog
        open={pendingRemoval !== null}
        onOpenChange={(next) => {
          if (!next) setPendingRemoval(null);
        }}
        tone="destructive"
        title={t("removeDialog.title")}
        description={
          <div className="space-y-2">
            <p>
              {t("removeDialog.description", {
                name: pendingRemoval ? pastorLabel(pendingRemoval.pastor, t("pastor.noName")) : "",
                district: pendingRemoval?.districtName ?? "",
              })}
            </p>
            {pendingRemoval?.clubs != null ? (
              <p>{t("removeDialog.clubs", { count: pendingRemoval.clubs })}</p>
            ) : null}
            {pendingRemoval?.waiting ? (
              <p>{t("removeDialog.waiting", { count: pendingRemoval.waiting })}</p>
            ) : null}
            {pendingRemoval?.leavesEmpty ? (
              <p className="text-warning">
                {t("removeDialog.leavesEmpty", { district: pendingRemoval.districtName })}
              </p>
            ) : null}
          </div>
        }
        confirmLabel={t("removeDialog.confirm")}
        cancelLabel={t("removeDialog.cancel")}
        onConfirm={confirmRemoval}
      />
    </>
  );
}

function DistrictBlock({
  district,
  canManage,
  onAssign,
  onRemove,
}: {
  district: DistrictPastorsEntry;
  canManage: boolean;
  onAssign: () => void;
  onRemove: (pastor: DistrictPastor) => void;
}) {
  const t = useTranslations("investiture_config.pastors");
  const tq = useTranslations("queues.investitures.settings.pastors");
  const { list, error } = district;
  const nobodyAuthorizes = list !== null && !list.pastors.some((p) => p.can_authorize);
  const isFull = list !== null && list.pastors.length >= list.slots;

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="font-medium text-sm">{district.name}</h3>
        {list && (
          <span className="text-muted-foreground text-sm tabular-nums">
            {t("district.count", { count: list.pastors.length, slots: list.slots })}
          </span>
        )}
        {nobodyAuthorizes && <StatusBadge intent="warning" label={tq("nobodyAuthorizes")} />}
        {list && canManage && list.can_assign && (
          <div className="ml-auto">
            {!isFull ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={t("district.assignAria", { district: district.name })}
                onClick={onAssign}
              >
                <UserPlus aria-hidden="true" />
                {t("district.assign")}
              </Button>
            ) : (
              isFull && <span className="text-muted-foreground text-sm">{t("district.full")}</span>
            )}
          </div>
        )}
      </div>

      {error && (
        <ErrorState
          variant="inline"
          retry
          kind={errorKind(error)}
          description={error.message}
          className="mt-3"
        />
      )}

      {nobodyAuthorizes && (
        <p className="mt-2 text-muted-foreground text-sm">
          {list.pastors.length === 0 ? tq("nobodyHelp") : tq("onlyInactiveHelp")}
        </p>
      )}

      {list && list.pastors.length > 0 && (
        <ul className="mt-3 divide-y rounded-lg border">
          {list.pastors.map((pastor) => (
            <PastorItem
              key={pastor.user_id}
              pastor={pastor}
              canManage={canManage && list.can_assign}
              onRemove={() => onRemove(pastor)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

type PastorFlag = "ok" | "inactive" | "roleMissing";

function PastorItem({
  pastor,
  canManage,
  onRemove,
}: {
  pastor: DistrictPastor;
  canManage: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations("investiture_config.pastors.pastor");
  const name = pastor.user_name?.trim() || t("noName");
  const flag: PastorFlag = pastor.account_inactive
    ? "inactive"
    : pastor.role_missing
      ? "roleMissing"
      : "ok";

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium text-sm">{name}</span>
          <ExceptionStatus
            value={flag}
            normal={["ok"]}
            labels={{ ok: "", inactive: t("accountInactive"), roleMissing: t("roleMissing") }}
            intents={{ inactive: "neutral", roleMissing: "warning" }}
          />
        </div>
        <p className="truncate text-muted-foreground text-xs">{pastor.email ?? t("noEmail")}</p>
        {flag !== "ok" && <p className="text-muted-foreground text-xs">{t("inactiveHelp")}</p>}
      </div>
      {canManage && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("removeAria", { name })}
          onClick={onRemove}
        >
          {t("remove")}
        </Button>
      )}
    </li>
  );
}

// ─── Quota ───────────────────────────────────────────────────────────────────

function QuotaRow({ quota: initial, busiest }: { quota: PastorQuota; busiest: number }) {
  const t = useTranslations("investiture_config.pastors.quota");
  const tRoot = useTranslations("investiture_requests");
  const router = useRouter();
  const [saved, setSaved] = useState<PastorQuota | null>(null);
  const view = saved ?? initial;
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(view.slots));
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showError, setShowError] = useState(false);

  const trimmed = value.trim();
  const valid = /^\d{1,4}$/.test(trimmed) && Number(trimmed) >= 1;
  const tooLow = valid && Number(trimmed) < busiest;
  const problem = !valid ? t("mustBePositive") : tooLow ? t("conflict", { count: busiest }) : (serverError ?? "");

  function openDialog() {
    setValue(String(view.slots));
    setServerError(null);
    setShowError(false);
    setOpen(true);
  }

  async function save() {
    if (problem) {
      setShowError(true);
      return;
    }
    setPending(true);
    try {
      const result = await updatePastorQuota(Number(trimmed));
      setSaved(result);
      toast.success(t("saved"));
      setOpen(false);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setServerError(t("conflict", { count: busiest }));
        setShowError(true);
      } else {
        toast.error(getInvestitureRequestErrorMessage(error, tRoot));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <SettingsRow
        label={<span className="font-medium text-sm">{t("title")}</span>}
        description={view.can_edit ? t("description") : t("readOnly")}
        control={
          <div className="flex items-center gap-3">
            <p className="text-sm tabular-nums">{t("current", { slots: view.slots })}</p>
            {view.can_edit ? (
              <Button type="button" variant="outline" onClick={openDialog}>
                {t("change")}
              </Button>
            ) : null}
          </div>
        }
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("dialogTitle")}</DialogTitle>
            <DialogDescription>{t("dialogSub")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="pastor-quota">{t("label")}</Label>
            <Input
              id="pastor-quota"
              className="w-24"
              inputMode="numeric"
              value={value}
              aria-invalid={showError && Boolean(problem)}
              aria-describedby={showError && problem ? "pastor-quota-error" : undefined}
              onChange={(event) => {
                setValue(event.target.value);
                setServerError(null);
              }}
            />
            {showError && problem ? (
              <p id="pastor-quota-error" role="alert" className="text-destructive text-xs">
                {problem}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="button" loading={pending} onClick={() => void save()}>
              {t("save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
