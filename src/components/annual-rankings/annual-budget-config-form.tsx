"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

import {
  FormModalBody,
  FormModalFooter,
  FormModalSteps,
  useFormModal,
} from "@/components/shared/form-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  buildAnnualRankingConfigSchema,
  type AnnualRankingConfigFormValues,
} from "@/lib/annual-rankings/annual-ranking-config-validation";
import { configReturnHref, tierThresholds } from "@/lib/annual-rankings/progress-scope";
import { COMPONENT_CATALOG, DEFAULT_AXES, SECTION_CATALOG } from "@/lib/annual-rankings/ranking-config-catalog";
import {
  createAnnualRankingConfig,
  updateAnnualRankingConfig,
  type AnnualRankingConfig,
  type RankingTier,
} from "@/lib/api/annual-rankings";
import type { ClubType, EcclesiasticalYear } from "@/lib/api/catalogs";
import type { LocalField, Union } from "@/lib/api/geography";
import { useFormatNumber } from "@/lib/format-locale";

const ANNUAL_FOLDER_COMPONENT = "annual_evidence_folder";

type AxisKey = (typeof SECTION_CATALOG)[number]["axis_key"];
type ScopeValue = `union:${number}` | `field:${number}`;

export type AnnualBudgetConfigFormProps = {
  mode: "create" | "edit";
  config?: AnnualRankingConfig;
  /** Every budget the actor can see: duplicate check and the union warning. */
  configs: readonly AnnualRankingConfig[];
  unions: readonly Union[];
  localFields: readonly LocalField[];
  clubTypes: readonly ClubType[];
  ecclesiasticalYears: readonly EcclesiasticalYear[];
  tiers: readonly RankingTier[];
  /** Preselected filters when creating (the screen's type and year). */
  initialClubTypeId?: number;
  initialYearId?: number;
};

function scopeOf(config: AnnualRankingConfig): ScopeValue {
  return config.local_field_id !== null ? `field:${config.local_field_id}` : `union:${config.union_id ?? 0}`;
}

function parseScope(value: ScopeValue | ""): { unionId: number | null; localFieldId: number | null } {
  if (!value) return { unionId: null, localFieldId: null };
  const [kind, id] = value.split(":");
  return kind === "union"
    ? { unionId: Number(id), localFieldId: null }
    : { unionId: null, localFieldId: Number(id) };
}

/** National proportions of `DEFAULT_AXES`, scaled to `total` (the last part takes the rounding). */
function scaleShares(shares: readonly number[], total: number): number[] {
  const sum = shares.reduce((acc, value) => acc + value, 0);
  if (sum <= 0 || total <= 0) return shares.map(() => 0);
  const scaled = shares.map((share) => Math.floor((share / sum) * total));
  const rest = total - scaled.reduce((acc, value) => acc + value, 0);
  scaled[scaled.length - 1] = (scaled[scaled.length - 1] ?? 0) + rest;
  return scaled;
}

function defaultComponentShares(axisKey: AxisKey): Record<string, number> {
  const axis = DEFAULT_AXES.find((item) => item.axis_key === axisKey);
  const shares: Record<string, number> = {};
  for (const component of axis?.components ?? []) shares[component.component_key] = component.max_points;
  return shares;
}

function initialAxisPoints(config: AnnualRankingConfig | undefined): Record<AxisKey, number> {
  const points = { administrative: 0, operational: 0 } as Record<AxisKey, number>;
  for (const axis of config?.axes ?? []) {
    if (axis.axis_key in points) points[axis.axis_key as AxisKey] = axis.max_points;
  }
  return points;
}

function initialComponentPoints(config: AnnualRankingConfig | undefined): Record<string, number> {
  const points: Record<string, number> = {};
  for (const axis of config?.axes ?? []) {
    for (const component of axis.components) points[component.component_key] = component.max_points;
  }
  return points;
}

function toNumber(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

/**
 * Budget form in three steps (Alcance y año → Ejes → Componentes). Works in the
 * route modal and in the full-page frame (`useFormModal`).
 */
export function AnnualBudgetConfigForm({
  mode,
  config,
  configs,
  unions,
  localFields,
  clubTypes,
  ecclesiasticalYears,
  tiers,
  initialClubTypeId,
  initialYearId,
}: AnnualBudgetConfigFormProps) {
  const t = useTranslations("evaluation.progress.annual.budgetForm");
  const tModal = useTranslations("shared.formModal");
  const tValidation = useTranslations("annual_folders.rankingConfigValidation");
  const formatNumber = useFormatNumber();
  // Direct load: back to Configuración with the level and filters the route carried.
  const modal = useFormModal(configReturnHref(useSearchParams()));
  const schema = useMemo(() => buildAnnualRankingConfigSchema(tValidation), [tValidation]);
  const isEdit = mode === "edit";

  const firstScope: ScopeValue | "" = config
    ? scopeOf(config)
    : unions[0]
      ? `union:${unions[0].union_id}`
      : localFields[0]
        ? `field:${localFields[0].local_field_id}`
        : "";

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<ScopeValue | "">(firstScope);
  const [yearId, setYearId] = useState<number>(
    config?.ecclesiastical_year_id ??
      initialYearId ??
      ecclesiasticalYears.find((year) => year.active)?.ecclesiastical_year_id ??
      ecclesiasticalYears[0]?.ecclesiastical_year_id ??
      0,
  );
  const [clubTypeId, setClubTypeId] = useState<number>(
    config?.club_type_id ?? initialClubTypeId ?? clubTypes[0]?.club_type_id ?? 0,
  );
  const [maxPoints, setMaxPoints] = useState<number>(config?.max_points ?? 1000);
  const [axisPoints, setAxisPoints] = useState<Record<AxisKey, number>>(() => initialAxisPoints(config));
  const [componentPoints, setComponentPoints] = useState<Record<string, number>>(() =>
    initialComponentPoints(config),
  );
  const [componentsTouched, setComponentsTouched] = useState(Boolean(config));

  const fieldsByUnion = useMemo(() => {
    const map = new Map<number, LocalField[]>();
    for (const field of localFields) {
      map.set(field.union_id, [...(map.get(field.union_id) ?? []), field]);
    }
    return map;
  }, [localFields]);
  const orphanFields = localFields.filter((field) => !unions.some((union) => union.union_id === field.union_id));

  const { unionId, localFieldId } = parseScope(scope);
  const scopeName =
    unionId !== null
      ? (unions.find((union) => union.union_id === unionId)?.name ?? "")
      : (localFields.find((field) => field.local_field_id === localFieldId)?.name ?? "");
  const typeName = clubTypes.find((type) => type.club_type_id === clubTypeId)?.name ?? "";
  const yearName = ecclesiasticalYears.find((year) => year.ecclesiastical_year_id === yearId)?.name ?? "";

  const duplicate = !isEdit
    ? configs.find(
        (item) =>
          item.active &&
          item.club_type_id === clubTypeId &&
          item.ecclesiastical_year_id === yearId &&
          (unionId !== null
            ? item.union_id === unionId && item.local_field_id === null
            : item.local_field_id === localFieldId),
      )
    : undefined;
  const overriddenFields =
    !isEdit && unionId !== null
      ? configs.filter(
          (item) =>
            item.active &&
            item.local_field_id !== null &&
            item.local_field?.union_id === unionId &&
            item.club_type_id === clubTypeId &&
            item.ecclesiastical_year_id === yearId,
        ).length
      : 0;
  const diamond = tierThresholds(tiers, maxPoints > 0 ? maxPoints : null)[0];

  const axisTotal = SECTION_CATALOG.reduce((sum, axis) => sum + (axisPoints[axis.axis_key] ?? 0), 0);
  const axisRest = maxPoints - axisTotal;

  function validateScopeStep(): string | null {
    if (!scope) return t("errors.scope");
    if (!yearId) return t("errors.year");
    if (!clubTypeId) return t("errors.clubType");
    if (!Number.isInteger(maxPoints) || maxPoints <= 0) return t("errors.maxPoints");
    if (duplicate) return t("errors.duplicate", { type: typeName, year: yearName, scope: scopeName });
    return null;
  }

  function validateAxesStep(): string | null {
    if (axisRest !== 0) return t("errors.axesSum", { max: formatNumber(maxPoints) });
    if (SECTION_CATALOG.some((axis) => (axisPoints[axis.axis_key] ?? 0) <= 0)) return t("errors.axisEmpty");
    return null;
  }

  function componentRest(axisKey: AxisKey): number {
    const total = COMPONENT_CATALOG.filter((item) => item.axis_key === axisKey).reduce(
      (sum, item) => sum + (componentPoints[item.component_key] ?? 0),
      0,
    );
    return (axisPoints[axisKey] ?? 0) - total;
  }

  function validateComponentsStep(): string | null {
    if ((componentPoints[ANNUAL_FOLDER_COMPONENT] ?? 0) < 1) return t("errors.folderRequired");
    const off = SECTION_CATALOG.find((axis) => componentRest(axis.axis_key) !== 0);
    if (off) return t("errors.componentsSum", { axis: t(`axes.${off.axis_key}`) });
    return null;
  }

  /** First visit to Ejes / Componentes when creating: suggest the national proportions. */
  function suggestAxes() {
    if (isEdit || axisTotal > 0) return;
    const shares = scaleShares(
      SECTION_CATALOG.map((axis) => DEFAULT_AXES.find((item) => item.axis_key === axis.axis_key)?.max_points ?? 0),
      maxPoints,
    );
    setAxisPoints(
      Object.fromEntries(SECTION_CATALOG.map((axis, index) => [axis.axis_key, shares[index] ?? 0])) as Record<
        AxisKey,
        number
      >,
    );
  }

  function suggestComponents() {
    if (componentsTouched) return;
    const next: Record<string, number> = {};
    for (const axis of SECTION_CATALOG) {
      const items = COMPONENT_CATALOG.filter((item) => item.axis_key === axis.axis_key);
      const shares = defaultComponentShares(axis.axis_key);
      const scaled = scaleShares(
        items.map((item) => shares[item.component_key] ?? 0),
        axisPoints[axis.axis_key] ?? 0,
      );
      items.forEach((item, index) => {
        next[item.component_key] = scaled[index] ?? 0;
      });
    }
    setComponentPoints(next);
    setComponentsTouched(true);
  }

  function goTo(next: number) {
    setError(null);
    setDirection(next > step ? "forward" : "back");
    setStep(next);
  }

  function goForward() {
    const problem = step === 0 ? validateScopeStep() : validateAxesStep();
    if (problem) {
      setError(problem);
      return;
    }
    if (step === 0) suggestAxes();
    if (step === 1) suggestComponents();
    goTo(step + 1);
  }

  function buildValues(): AnnualRankingConfigFormValues {
    return {
      annual_ranking_config_id: config?.annual_ranking_config_id,
      scope_type: unionId !== null ? "union" : "local_field",
      union_id: unionId,
      local_field_id: localFieldId,
      ecclesiastical_year_id: yearId,
      club_type_id: clubTypeId,
      max_points: maxPoints,
      axes: SECTION_CATALOG.map((axis) => ({
        axis_key: axis.axis_key,
        label: axis.label,
        max_points: axisPoints[axis.axis_key] ?? 0,
        sort_order: axis.sort_order,
        // Components with 0 points are simply not part of the budget.
        components: COMPONENT_CATALOG.filter(
          (item) => item.axis_key === axis.axis_key && (componentPoints[item.component_key] ?? 0) > 0,
        ).map((item, index) => ({
          component_key: item.component_key,
          label: item.label,
          max_points: componentPoints[item.component_key] ?? 0,
          sort_order: index + 1,
        })),
      })),
    };
  }

  async function save() {
    const problem = validateComponentsStep();
    if (problem) {
      setError(problem);
      return;
    }
    const parsed = schema.safeParse(buildValues());
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("errors.generic"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (parsed.data.annual_ranking_config_id) {
        await updateAnnualRankingConfig(parsed.data.annual_ranking_config_id, {
          max_points: parsed.data.max_points,
          axes: parsed.data.axes,
        });
        toast.success(t("updated"));
      } else {
        await createAnnualRankingConfig(parsed.data);
        toast.success(t("created"));
      }
      modal.complete();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("errors.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 2) goForward();
    else void save();
  }

  function restStatus(rest: number) {
    if (rest === 0) return <StatusBadge intent="success" icon={CheckCircle2} label={t("restComplete")} size="sm" />;
    return (
      <StatusBadge
        intent="warning"
        icon={AlertTriangle}
        label={rest > 0 ? t("restMissing", { points: formatNumber(rest) }) : t("restOver", { points: formatNumber(-rest) })}
        size="sm"
      />
    );
  }

  const steps = [t("steps.scope"), t("steps.axes"), t("steps.components")];

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <FormModalSteps steps={steps} current={step} />
      <FormModalBody stepKey={step} direction={direction}>
        {step === 0 ? (
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="budget-scope">{t("scope")}</Label>
              <Select value={scope} onValueChange={(value) => setScope(value as ScopeValue)} disabled={isEdit}>
                <SelectTrigger id="budget-scope" className="w-full">
                  <SelectValue placeholder={t("scopePlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {unions.map((union) => (
                    <SelectGroup key={union.union_id}>
                      <SelectLabel>{union.name}</SelectLabel>
                      <SelectItem value={`union:${union.union_id}`}>
                        {t("wholeUnion", { union: union.name })}
                      </SelectItem>
                      {(fieldsByUnion.get(union.union_id) ?? []).map((field) => (
                        <SelectItem key={field.local_field_id} value={`field:${field.local_field_id}`}>
                          {field.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                  {orphanFields.map((field) => (
                    <SelectItem key={field.local_field_id} value={`field:${field.local_field_id}`}>
                      {field.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="budget-year">{t("year")}</Label>
              <Select value={String(yearId)} onValueChange={(value) => setYearId(Number(value))} disabled={isEdit}>
                <SelectTrigger id="budget-year" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ecclesiasticalYears.map((year) => (
                    <SelectItem key={year.ecclesiastical_year_id} value={String(year.ecclesiastical_year_id)}>
                      {year.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="budget-type">{t("clubType")}</Label>
              <Select value={String(clubTypeId)} onValueChange={(value) => setClubTypeId(Number(value))} disabled={isEdit}>
                <SelectTrigger id="budget-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {clubTypes.map((type) => (
                    <SelectItem key={type.club_type_id} value={String(type.club_type_id)}>
                      {type.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="budget-max">{t("maxPoints")}</Label>
              <Input
                id="budget-max"
                type="number"
                inputMode="numeric"
                min={1}
                value={maxPoints || ""}
                onChange={(event) => setMaxPoints(toNumber(event.target.value))}
                aria-describedby="budget-max-hint"
                className="tabular-nums"
              />
              <p id="budget-max-hint" className="text-sm text-muted-foreground">
                {diamond?.fromPoints != null
                  ? t("maxPointsHint", { tier: diamond.name, points: formatNumber(diamond.fromPoints) })
                  : null}
              </p>
            </div>
            {isEdit ? <p className="text-sm text-muted-foreground sm:col-span-2">{t("editNote")}</p> : null}
            {overriddenFields > 0 ? (
              <p className="flex gap-2 text-sm text-foreground sm:col-span-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                {t("unionOverrides", { count: overriddenFields, union: scopeName })}
              </p>
            ) : null}
          </div>
        ) : step === 1 ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{t("axesIntro", { max: formatNumber(maxPoints) })}</p>
              {restStatus(axisRest)}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {SECTION_CATALOG.map((axis) => (
                <div key={axis.axis_key} className="space-y-2">
                  <Label htmlFor={`axis-${axis.axis_key}`}>{t(`axes.${axis.axis_key}`)}</Label>
                  <Input
                    id={`axis-${axis.axis_key}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={axisPoints[axis.axis_key] || ""}
                    onChange={(event) => {
                      setAxisPoints((prev) => ({ ...prev, [axis.axis_key]: toNumber(event.target.value) }));
                      setComponentsTouched(isEdit);
                    }}
                    className="tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground">{t("componentsIntro")}</p>
            {SECTION_CATALOG.map((axis) => (
              <fieldset key={axis.axis_key} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <legend className="text-sm font-semibold text-foreground">
                    {t("axisOf", { axis: t(`axes.${axis.axis_key}`), points: formatNumber(axisPoints[axis.axis_key] ?? 0) })}
                  </legend>
                  {restStatus(componentRest(axis.axis_key))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {COMPONENT_CATALOG.filter((item) => item.axis_key === axis.axis_key).map((item) => (
                    <div key={item.component_key} className="space-y-1.5">
                      <Label htmlFor={`component-${item.component_key}`}>{t(`components.${item.component_key}`)}</Label>
                      <Input
                        id={`component-${item.component_key}`}
                        type="number"
                        inputMode="numeric"
                        min={item.component_key === ANNUAL_FOLDER_COMPONENT ? 1 : 0}
                        value={componentPoints[item.component_key] ?? 0}
                        onChange={(event) =>
                          setComponentPoints((prev) => ({
                            ...prev,
                            [item.component_key]: toNumber(event.target.value),
                          }))
                        }
                        className="tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        )}
        {error ? (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </FormModalBody>
      <FormModalFooter step={step} total={steps.length}>
        {step === 0 ? (
          <Button type="button" variant="outline" onClick={modal.close}>
            {t("cancel")}
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={() => goTo(step - 1)} disabled={saving}>
            {tModal("back")}
          </Button>
        )}
        {step < 2 ? (
          <Button type="submit">{tModal("continue")}</Button>
        ) : (
          <Button type="submit" loading={saving}>
            {isEdit ? t("saveEdit") : t("saveCreate")}
          </Button>
        )}
      </FormModalFooter>
    </form>
  );
}
