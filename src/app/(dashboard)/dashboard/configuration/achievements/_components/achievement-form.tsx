"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { useFormatNumber } from "@/lib/format-locale";
import { ImageIcon, Info, Plus, Trash2 } from "lucide-react";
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ACHIEVEMENT_TIERS,
  ACHIEVEMENT_TYPES,
  CLUB_TYPE_EVENTS,
  CLUB_TYPE_IDS,
  buildCriteria,
  conditionFromDraft,
  defaultConditions,
  draftFromCondition,
  eventMessageId,
  firstInvalidCondition,
  lowerFirst,
  parseCriteria,
  type ConditionDraft,
} from "@/lib/achievements/rules";
import { achievementsListHref } from "@/lib/achievements/achievement-form-data";
import type { AchievementActionState } from "@/lib/achievements/actions";
import {
  uploadAchievementImage,
  type AchievementTier,
  type AchievementType,
} from "@/lib/api/achievements";

import { AchievementMedal } from "./achievement-medal";
import { useRuleWords } from "./rule-text";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

type AchievementRecord = Record<string, unknown>;

interface AchievementFormProps {
  mode: "create" | "edit";
  achievement?: AchievementRecord | null;
  achievementId?: number | null;
  categoryId?: number | null;
  categories?: { id: number; name: string }[];
  allAchievements?: { id: number; name: string }[];
  /** Events a condition can use (the seven SACDIA registers). */
  events: string[];
  /** Members who already have it (edit): they keep it when the rule changes. */
  earnedCount?: number;
  formAction: (
    state: AchievementActionState,
    formData: FormData,
  ) => Promise<AchievementActionState>;
  actionState: AchievementActionState;
  /** List the form returns to on cancel (full-page fallback). */
  cancelHref?: string;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/webp"];
const NONE = "none";

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

function positive(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button loading={pending} type="submit">
      {label}
    </Button>
  );
}

/**
 * Create / edit an achievement in two steps: «Qué es» (name, description,
 * category, tier, points, badge) and «Cómo se obtiene» (type, conditions with
 * the real events, prerequisite, secret). Alcance and repetición had no effect
 * and are no longer asked; the API still gets the values it requires.
 */
export function AchievementForm({
  mode,
  achievement,
  achievementId: achievementIdProp,
  categoryId,
  categories = [],
  allAchievements = [],
  events,
  earnedCount = 0,
  formAction,
  actionState,
  cancelHref = achievementsListHref(),
}: AchievementFormProps) {
  const t = useTranslations("achievements.form");
  const tTier = useTranslations("achievements.cards.preview.tierLabels");
  const tTypeOptions = useTranslations("achievements.rule.typeOptions");
  const tRule = useTranslations("achievements.rule");
  const tToast = useTranslations("achievements.toasts");
  const tModal = useTranslations("shared.formModal");
  const formatNumber = useFormatNumber();
  const words = useRuleWords();
  const modal = useFormModal(cancelHref);
  const isEdit = mode === "edit";

  const resolvedId =
    achievementIdProp ?? (isEdit ? positive(achievement?.achievement_id ?? achievement?.id) : null);

  const initialType = (text(achievement?.type) as AchievementType) || "THRESHOLD";
  const initialConditions = useMemo(() => {
    const parsed = parseCriteria(achievement?.criteria);
    return (parsed.length > 0 ? parsed : defaultConditions(initialType)).map(draftFromCondition);
  }, [achievement?.criteria, initialType]);

  const [step, setStep] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [name, setName] = useState(text(achievement?.name));
  const [description, setDescription] = useState(text(achievement?.description));
  const [category, setCategory] = useState(
    String(positive(achievement?.category_id) ?? categoryId ?? categories[0]?.id ?? ""),
  );
  const [tier, setTier] = useState<AchievementTier>((text(achievement?.tier) as AchievementTier) || "BRONZE");
  const [points, setPoints] = useState(String(positive(achievement?.points) ?? 10));
  const [type, setType] = useState<AchievementType>(initialType);
  const [conditions, setConditions] = useState<ConditionDraft[]>(initialConditions);
  const [prerequisite, setPrerequisite] = useState(
    String(positive(achievement?.prerequisite_id) ?? NONE),
  );
  const [secret, setSecret] = useState(achievement?.secret === true);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const [state, action] = useActionState<AchievementActionState, FormData>(async (prev, formData) => {
    const result = await formAction(prev, formData);
    if (result.ok) {
      const id = result.achievementId ?? resolvedId;
      if (file && id) {
        try {
          await uploadAchievementImage(id, file);
        } catch {
          toast.error(t("imageFailed"));
        }
      }
      toast.success(tToast(isEdit ? "achievementUpdated" : "achievementCreated"));
      modal.complete();
    }
    return result;
  }, actionState);

  // A server error that belongs to a field sends the user to the step that holds it.
  useEffect(() => {
    if (!state.field) return;
    setStep(state.field === "type" || state.field === "criteria" ? 1 : 0);
  }, [state]);

  const steps = [t("steps.what"), t("steps.how")];
  const eventSet = useMemo(() => new Set(events), [events]);

  function errorsForStep(index: number) {
    const found: Record<string, string> = {};
    if (index === 0) {
      const trimmed = name.trim();
      if (!trimmed) found.name = t("errors.nameRequired");
      else if (
        allAchievements.some(
          (item) => item.id !== resolvedId && item.name.trim().toLowerCase() === trimmed.toLowerCase(),
        )
      ) {
        found.name = t("errors.nameTaken");
      }
      if (!description.trim()) found.description = t("errors.descriptionRequired");
      if (!/^\d+$/.test(points.trim()) || Number(points) < 1 || Number(points) > 500) {
        found.points = t("errors.points");
      }
    } else {
      const bad = firstInvalidCondition(type, conditions);
      if (bad >= 0) found[`target${bad}`] = t("errors.target");
      if (type !== "STREAK" && type !== "COLLECTION" && type !== "MILESTONE") {
        const unknown = conditions.findIndex((condition) => !eventSet.has(condition.event));
        if (unknown >= 0) found[`event${unknown}`] = t("errors.event");
      }
    }
    return found;
  }

  const errors = showErrors ? errorsForStep(step) : {};

  function goNext() {
    if (Object.keys(errorsForStep(0)).length > 0) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep(1);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (step === 0) {
      event.preventDefault();
      goNext();
      return;
    }
    if (Object.keys(errorsForStep(1)).length > 0 || Object.keys(errorsForStep(0)).length > 0) {
      event.preventDefault();
      setShowErrors(true);
      if (Object.keys(errorsForStep(0)).length > 0) setStep(0);
    }
  }

  function changeType(next: AchievementType) {
    setType(next);
    setConditions(defaultConditions(next).map(draftFromCondition));
  }

  function updateCondition(index: number, patch: Partial<ConditionDraft>) {
    setConditions((prev) =>
      prev.map((condition, i) => {
        if (i !== index) return condition;
        const next = { ...condition, ...patch };
        if (patch.event && !CLUB_TYPE_EVENTS.includes(patch.event)) next.clubTypeId = "";
        return next;
      }),
    );
  }

  function pickFile(selected: File | undefined) {
    if (!selected) return;
    if (!IMAGE_TYPES.includes(selected.type)) {
      toast.error(t("image.typeError"));
      return;
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      toast.error(t("image.sizeError"));
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  }

  const criteria = useMemo(
    () => buildCriteria(type, conditions.map((draft) => conditionFromDraft(type, draft))),
    [type, conditions],
  );
  const sentence = useMemo(() => {
    const parts = conditions.map((draft) => lowerFirst(words(conditionFromDraft(type, draft))));
    return parts.join(` ${tRule("and")} `);
    // `words` only reads messages already loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conditions, type, tRule]);

  const badgeUrl = preview ?? (text(achievement?.badge_image_url) || null);
  const categoryName = categories.find((item) => String(item.id) === category)?.name;
  const preId = prerequisite === NONE ? "" : prerequisite;

  const fieldError = (key: string) =>
    errors[key] ? (
      <p id={`ach-${key}-error`} role="alert" className="text-destructive text-xs">
        {errors[key]}
      </p>
    ) : null;

  return (
    <form
      action={action}
      onSubmit={(event) => {
        onSubmit(event);
        keepValuesOnSubmit(action)(event);
      }}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      aria-label={isEdit ? t("editAria") : t("createAria")}
    >
      {/* What the API needs; the step fields are controlled, so the form posts these. */}
      {isEdit && resolvedId !== null ? <input type="hidden" name="id" value={String(resolvedId)} /> : null}
      <input type="hidden" name="name" value={name.trim()} />
      <input type="hidden" name="description" value={description.trim()} />
      <input type="hidden" name="category_id" value={category} />
      <input type="hidden" name="tier" value={tier} />
      <input type="hidden" name="points" value={points.trim()} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="criteria" value={JSON.stringify(criteria)} />
      <input type="hidden" name="prerequisite_id" value={preId} />
      <input type="hidden" name="secret" value={secret ? "on" : ""} />
      <input type="hidden" name="active" value={achievement ? (achievement.active === false ? "" : "on") : "on"} />
      <input type="hidden" name="scope" value={text(achievement?.scope) || "GLOBAL"} />
      <input type="hidden" name="repeatable" value={achievement?.repeatable === true ? "on" : ""} />
      {positive(achievement?.max_repeats) ? (
        <input type="hidden" name="max_repeats" value={String(positive(achievement?.max_repeats))} />
      ) : null}

      <FormModalSteps steps={steps} current={step} />
      <FormModalBody stepKey={step} direction={step === 0 ? "back" : "forward"} className="space-y-5">
        {state.error ? (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-destructive text-sm">
            {state.error}
          </p>
        ) : null}

        {step === 0 ? (
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-3">
            <div className="space-y-2 sm:col-span-3">
              <Label htmlFor="ach-name">
                {t("fields.name")}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </Label>
              <Input
                id="ach-name"
                value={name}
                maxLength={80}
                autoComplete="off"
                aria-required="true"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "ach-name-error" : undefined}
                onChange={(event) => setName(event.target.value)}
              />
              {fieldError("name")}
            </div>

            <div className="space-y-2 sm:col-span-3">
              <Label htmlFor="ach-description">
                {t("fields.description")}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </Label>
              <Textarea
                id="ach-description"
                rows={2}
                maxLength={200}
                value={description}
                className="min-h-[70px] resize-none"
                aria-required="true"
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? "ach-description-error" : undefined}
                onChange={(event) => setDescription(event.target.value)}
              />
              {fieldError("description")}
            </div>

            <div className="space-y-2">
              <Label htmlFor="ach-category">{t("fields.category")}</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="ach-category" className="w-full">
                  <SelectValue placeholder={t("fields.categoryPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ach-tier">{t("fields.tier")}</Label>
              <Select value={tier} onValueChange={(value) => setTier(value as AchievementTier)}>
                <SelectTrigger id="ach-tier" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACHIEVEMENT_TIERS.map((value) => (
                    <SelectItem key={value} value={value}>
                      {tTier(value)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ach-points">{t("fields.points")}</Label>
              <Input
                id="ach-points"
                inputMode="numeric"
                value={points}
                aria-invalid={Boolean(errors.points)}
                aria-describedby={errors.points ? "ach-points-error" : undefined}
                onChange={(event) => setPoints(event.target.value)}
              />
              {fieldError("points")}
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
              <AchievementMedal
                tier={tier}
                secret={secret}
                icon={null}
                imageUrl={badgeUrl}
                size={44}
              />
              <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                <b className="block font-medium">{t("image.title")}</b>
                <p className="text-muted-foreground text-xs">
                  {badgeUrl ? t("image.current") : t("image.none")} {t("image.hint")}
                </p>
                {categoryName ? <span className="sr-only">{categoryName}</span> : null}
              </div>
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-label={t("image.input")}
                onChange={(event) => pickFile(event.target.files?.[0])}
              />
              <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
                <ImageIcon aria-hidden="true" />
                {badgeUrl ? t("image.change") : t("image.upload")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="ach-type">{t("fields.type")}</Label>
              <Select value={type} onValueChange={(value) => changeType(value as AchievementType)}>
                <SelectTrigger id="ach-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACHIEVEMENT_TYPES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {tTypeOptions(value)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div role="group" aria-label={t("conditions.label")} className="space-y-3 rounded-xl border p-4">
              {conditions.map((condition, index) => (
                <ConditionRow
                  key={index}
                  index={index}
                  type={type}
                  condition={condition}
                  events={events}
                  canRemove={type === "COMPOUND" && conditions.length > 2}
                  targetError={errors[`target${index}`]}
                  eventError={errors[`event${index}`]}
                  onChange={(patch) => updateCondition(index, patch)}
                  onRemove={() => setConditions((prev) => prev.filter((_, i) => i !== index))}
                />
              ))}
              {type === "COMPOUND" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setConditions((prev) => [
                      ...prev,
                      { event: events.includes("camporee.participated") ? "camporee.participated" : (events[0] ?? "activity.attended"), target: "1", clubTypeId: "" },
                    ])
                  }
                >
                  <Plus aria-hidden="true" />
                  {t("conditions.add")}
                </Button>
              ) : null}
            </div>

            <p className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                {t.rich("conditions.sentence", {
                  sentence,
                  b: (chunks) => <b className="font-semibold">{chunks}</b>,
                })}
              </span>
            </p>

            <div className="space-y-2">
              <Label htmlFor="ach-prerequisite">{t("fields.prerequisite")}</Label>
              <Select
                value={prerequisite === NONE ? "" : prerequisite}
                // Radix emits "" when its hidden native select resets; that is never a choice.
                onValueChange={(value) => {
                  if (value) setPrerequisite(value);
                }}
              >
                <SelectTrigger id="ach-prerequisite" className="w-full">
                  <SelectValue placeholder={t("fields.nothingBefore")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("fields.nothingBefore")}</SelectItem>
                  {allAchievements
                    .filter((item) => item.id !== resolvedId)
                    .map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
              <div className="space-y-0.5">
                <Label htmlFor="ach-secret">{t("fields.secret")}</Label>
                <p className="text-muted-foreground text-xs">{t("fields.secretHint")}</p>
              </div>
              <Switch id="ach-secret" checked={secret} onCheckedChange={setSecret} />
            </div>

            {isEdit && earnedCount > 0 ? (
              <p className="flex items-start gap-2 text-sm">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{t("keepers", { count: earnedCount, formatted: formatNumber(earnedCount) })}</span>
              </p>
            ) : null}
          </div>
        )}
      </FormModalBody>

      <FormModalFooter step={step} total={steps.length}>
        {step === 0 ? (
          <Button type="button" variant="outline" onClick={modal.close}>
            {t("cancel")}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setShowErrors(false);
              setStep(0);
            }}
          >
            {tModal("back")}
          </Button>
        )}
        {step === 0 ? (
          <Button type="button" onClick={goNext}>
            {t("next")}
          </Button>
        ) : (
          <SubmitButton label={isEdit ? t("submitEdit") : t("submitCreate")} />
        )}
      </FormModalFooter>
    </form>
  );
}

function ConditionRow({
  index,
  type,
  condition,
  events,
  canRemove,
  targetError,
  eventError,
  onChange,
  onRemove,
}: {
  index: number;
  type: AchievementType;
  condition: ConditionDraft;
  events: string[];
  canRemove: boolean;
  targetError?: string;
  eventError?: string;
  onChange: (patch: Partial<ConditionDraft>) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("achievements.form.conditions");
  const tEvents = useTranslations("achievements.rule.events");
  const tUnits = useTranslations("achievements.rule.units");
  const tClub = useTranslations("achievements.rule.clubTypes");
  const tRule = useTranslations("achievements.rule");

  const targetInput = (label: string) => (
    <Input
      id={`ach-target-${index}`}
      inputMode="numeric"
      className="w-20"
      aria-label={label}
      value={condition.target}
      aria-invalid={Boolean(targetError)}
      onChange={(event) => onChange({ target: event.target.value })}
    />
  );

  let body: React.ReactNode;
  if (type === "MILESTONE") {
    body = <p className="text-sm">{t("milestone")}</p>;
  } else if (type === "STREAK") {
    body = (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{t("streakBefore")}</span>
        {targetInput(t("streakWeeks"))}
        <span>{t("streakAfter")}</span>
      </div>
    );
  } else if (type === "COLLECTION") {
    body = (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{t("distinctBefore")}</span>
        {targetInput(t("distinctCategories"))}
        <span>{t("distinctAfter")}</span>
      </div>
    );
  } else {
    const known = events.includes(condition.event);
    const hasUnit = known && eventMessageId(condition.event) !== "";
    // Only a compound rule keeps a streak per condition; other types read it as a count.
    const streakUnit = type === "COMPOUND" ? condition.streakUnit : undefined;
    body = (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {type === "COMPOUND" && index > 0 ? (
          <span className="text-muted-foreground">{tRule("and")}</span>
        ) : null}
        <Select
          value={known ? condition.event : ""}
          onValueChange={(value) => onChange({ event: value })}
        >
          <SelectTrigger className="w-full sm:w-64" aria-label={t("event")} aria-invalid={Boolean(eventError)}>
            <SelectValue placeholder={t("eventPlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            {events.map((value) => (
              <SelectItem key={value} value={value}>
                {tEvents(eventMessageId(value) as never)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span>{t("atLeast")}</span>
        {targetInput(streakUnit ? t("inARow") : t("howMany"))}
        {streakUnit ? (
          <span>{t(`streakUnits.${streakUnit}`, { count: Number(condition.target) || 0 })}</span>
        ) : hasUnit ? (
          <span>{(tUnits as unknown as (key: string, values: { count: number }) => string)(eventMessageId(condition.event), { count: Number(condition.target) || 0 })}</span>
        ) : null}
        {CLUB_TYPE_EVENTS.includes(condition.event) ? (
          <Select
            value={condition.clubTypeId || "any"}
            onValueChange={(value) => onChange({ clubTypeId: value === "any" ? "" : value })}
          >
            <SelectTrigger className="w-full sm:w-52" aria-label={t("club")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">{t("anyClub")}</SelectItem>
              {CLUB_TYPE_IDS.map((id) => (
                <SelectItem key={id} value={String(id)}>
                  {t("ofClub", { club: tClub(String(id) as "1") })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {canRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("remove", { index: index + 1 })}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {body}
      {targetError ? (
        <p role="alert" className="text-destructive text-xs">
          {targetError}
        </p>
      ) : null}
      {eventError ? (
        <p role="alert" className="text-destructive text-xs">
          {eventError}
        </p>
      ) : null}
    </div>
  );
}
