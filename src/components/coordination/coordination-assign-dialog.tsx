"use client";

import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AlertCircle, Layers } from "lucide-react";

import type { AssignPreset } from "@/components/coordination/coordination-context";
import { isSlotTakenReason, useCoordinationErrorMessage } from "@/components/coordination/coordination-errors";
import {
  CandidateCombobox,
  ClubCombobox,
  usePickedFromCandidate,
  type PickedPerson,
} from "@/components/coordination/coordination-pickers";
import { RoleHelp, useCoordinationDates } from "@/components/coordination/coordination-ui";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  buildCoordinatorAssignmentPayload,
  createCoordinatorAssignment,
  extractCoordinationConflictReason,
  replaceCoordinatorAssignment,
  updateCoordinatorAssignment,
  type CoordinationFieldCoverage,
  type CoordinatorAssignmentType,
} from "@/lib/api/coordination";
import {
  activeZones,
  clubTypeName,
  clubsOf,
  directorConflicts,
  personName,
  sectionLabel,
  sectionsOfSlot,
  slotHolder,
  slotLabel,
  type Slot,
} from "@/lib/coordination/coverage";

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

function ErrorLine({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-1.5 text-destructive text-sm">
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

type Form = {
  person: PickedPerson | null;
  kind: CoordinatorAssignmentType;
  zoneId: number | null;
  clubTypeId: number | null;
  clubId: number | null;
  sectionId: number | null;
  start: string;
  end: string;
  replace: boolean;
};

function initialForm(
  coverage: CoordinationFieldCoverage,
  preset: AssignPreset,
  toPicked: ReturnType<typeof usePickedFromCandidate>,
): Form {
  const slot = preset.slot;
  const section =
    slot?.kind === "SECTION" ? coverage.sections.find((s) => s.club_section_id === slot.sectionId) : undefined;
  let person: PickedPerson | null = null;
  if (preset.person) {
    const p = preset.person;
    person =
      "director_section_ids" in p && Array.isArray(p.director_section_ids)
        ? toPicked(p)
        : { user_id: p.user_id, name: personName(p), sub: p.email ?? "" };
  }
  const kind = slot?.kind ?? preset.kind ?? (activeZones(coverage).length > 0 ? "ZONE" : "GENERAL");
  return {
    person,
    kind,
    zoneId: slot?.kind === "ZONE" ? slot.zoneId : null,
    clubTypeId: slot?.kind === "ZONE" ? slot.clubTypeId : null,
    clubId: section?.club_id ?? null,
    sectionId: slot?.kind === "SECTION" ? slot.sectionId : null,
    start: coverage.today,
    end: "",
    replace: Boolean(preset.replacing),
  };
}

function slotOfForm(form: Form): Slot | null {
  if (form.kind === "GENERAL") return { kind: "GENERAL" };
  if (form.kind === "ZONE") {
    return form.zoneId && form.clubTypeId ? { kind: "ZONE", zoneId: form.zoneId, clubTypeId: form.clubTypeId } : null;
  }
  return form.sectionId ? { kind: "SECTION", sectionId: form.sectionId } : null;
}

/**
 * Assign (or replace): person with search, the three scopes, the occupied slot
 * marked with who holds it and «Reemplazar», a director conflict per scope and
 * optional dates. Opens already filled from the gap that was touched.
 */
export function CoordinationAssignDialog({
  coverage,
  preset,
  onClose,
  onChanged,
}: {
  coverage: CoordinationFieldCoverage;
  /** Null: closed. */
  preset: AssignPreset | null;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  return (
    <Dialog open={preset !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="sm:max-w-xl">
        {preset ? (
          <AssignForm coverage={coverage} preset={preset} onClose={onClose} onChanged={onChanged} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AssignForm({
  coverage,
  preset,
  onClose,
  onChanged,
}: {
  coverage: CoordinationFieldCoverage;
  preset: AssignPreset;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("coordination");
  const errorMessage = useCoordinationErrorMessage();
  const toPicked = usePickedFromCandidate(coverage);
  const { long } = useCoordinationDates();
  const ids = useId();
  const [form, setForm] = useState<Form>(() => initialForm(coverage, preset, toPicked));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const set = (patch: Partial<Form>) => {
    setFailure(null);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const general = t("scope.general");
  const zones = activeZones(coverage);
  const slot = slotOfForm(form);
  const slotSections = slot ? sectionsOfSlot(coverage, slot) : null;
  const holder = slot ? slotHolder(coverage.assignments, slot) : null;
  const samePerson = Boolean(holder && form.person && holder.user.user_id === form.person.user_id);
  const conflicts = form.person && slotSections ? directorConflicts(form.person.director_section_ids, slotSections) : [];
  const replacing = Boolean(holder && !samePerson && form.replace);

  const personError = tried && !form.person ? t("assign.errors.person") : null;
  const zoneError = tried && form.kind === "ZONE" && !form.zoneId ? t("assign.errors.zone") : null;
  const typeError = tried && form.kind === "ZONE" && form.zoneId && !form.clubTypeId ? t("assign.errors.clubType") : null;
  const clubError = tried && form.kind === "SECTION" && !form.clubId ? t("assign.errors.club") : null;
  const sectionError = tried && form.kind === "SECTION" && form.clubId && !form.sectionId ? t("assign.errors.section") : null;
  const dateError = form.end && form.start && form.end < form.start ? t("assign.errors.dates") : null;
  const occupiedError = tried && holder && !samePerson && !form.replace ? t("assign.errors.occupied") : null;

  const blocked =
    !form.person || !slot || !form.start || Boolean(dateError) || samePerson || conflicts.length > 0 || Boolean(holder && !form.replace);

  const clubSections = form.clubId ? clubsOf(coverage.sections).find((c) => c.club_id === form.clubId)?.sections ?? [] : [];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTried(true);
    if (blocked || !form.person || !slot) return;
    setSaving(true);
    setFailure(null);
    const label = slotLabel(coverage, slot, general);
    try {
      if (holder && replacing) {
        const result = await replaceCoordinatorAssignment(holder.assignment_id, {
          user_id: form.person.user_id,
          start_date: form.start,
        });
        if (form.end && result?.created?.assignment_id) {
          await updateCoordinatorAssignment(result.created.assignment_id, { end_date: form.end });
        }
        toast.success(t("toast.replaced", { name: form.person.name, previous: personName(holder.user), scope: label }));
      } else {
        await createCoordinatorAssignment(
          coverage.local_field.local_field_id,
          buildCoordinatorAssignmentPayload({
            userId: form.person.user_id,
            assignmentType: slot.kind,
            zoneId: slot.kind === "ZONE" ? slot.zoneId : undefined,
            clubTypeId: slot.kind === "ZONE" ? slot.clubTypeId : undefined,
            clubSectionId: slot.kind === "SECTION" ? slot.sectionId : undefined,
            startDate: form.start,
            endDate: form.end || undefined,
          }),
        );
        toast.success(t("toast.assigned", { name: form.person.name, scope: label }));
      }
      onClose();
      await onChanged();
    } catch (error) {
      setFailure(errorMessage(error));
      // Someone took the slot meanwhile: reload so the dialog shows who and offers «Reemplazar».
      if (isSlotTakenReason(extractCoordinationConflictReason(error))) void onChanged();
    } finally {
      setSaving(false);
    }
  }

  const kindLabelId = `${ids}-kind`;
  let preview: ReactNode = null;
  if (slot && slotSections) {
    const zone = slot.kind === "ZONE" ? coverage.zones.find((z) => z.zone_id === slot.zoneId) : undefined;
    if (slotSections.length > 0) {
      const names = [...new Set(slotSections.map((s) => s.club_name))];
      const clubs =
        names.length <= 4
          ? names.join(", ")
          : t("assign.previewMore", { clubs: names.slice(0, 4).join(", "), count: names.length - 4 });
      preview =
        slot.kind === "GENERAL"
          ? t.rich("assign.previewField", { count: slotSections.length, b })
          : t.rich("assign.previewClubs", { count: slotSections.length, clubs, b });
    } else if (zone && zone.district_ids.length === 0) {
      preview = t("assign.previewNoDistricts", { zone: zone.name });
    } else {
      preview = t("assign.previewNone");
    }
  }

  const title = preset.replacing
    ? t("assign.titleReplace", { name: personName(preset.replacing.user) })
    : t("assign.title");

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{coverage.local_field.name}</DialogDescription>
      </DialogHeader>

      <div className="space-y-2">
        <Label htmlFor={`${ids}-person`}>{t("assign.person")}</Label>
        <CandidateCombobox
          id={`${ids}-person`}
          coverage={coverage}
          value={form.person}
          onChange={(person) => set({ person })}
          slotSections={slotSections}
          invalid={Boolean(personError)}
        />
        {personError ? <ErrorLine>{personError}</ErrorLine> : null}
      </div>

      {preset.replacing ? null : (
        <div className="space-y-2">
          <span id={kindLabelId} className="font-medium text-sm leading-none">
            {t("assign.scope")}
          </span>
          <Segmented<CoordinatorAssignmentType>
            fill
            labelledBy={kindLabelId}
            value={form.kind}
            onChange={(kind) => set({ kind, replace: false })}
            options={[
              { value: "GENERAL", label: t("scope.general") },
              { value: "ZONE", label: t("scope.zone") },
              { value: "SECTION", label: t("scope.section") },
            ]}
          />
        </div>
      )}

      {form.kind === "GENERAL" ? (
        <p className="text-muted-foreground text-sm">{t("assign.generalHint", { name: coverage.local_field.name })}</p>
      ) : null}

      {form.kind === "ZONE" && !preset.replacing ? (
        <div className="space-y-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${ids}-zone`}>{t("assign.zone")}</Label>
              <Select
                value={form.zoneId ? String(form.zoneId) : undefined}
                onValueChange={(value) => set({ zoneId: Number(value), replace: false })}
              >
                <SelectTrigger id={`${ids}-zone`} className="w-full" aria-invalid={Boolean(zoneError) || undefined}>
                  <SelectValue placeholder={zones.length ? t("assign.zonePlaceholder") : t("assign.noZones")} />
                </SelectTrigger>
                <SelectContent>
                  {zones.map((zone) => {
                    const names = coverage.districts
                      .filter((d) => zone.district_ids.includes(d.district_id))
                      .map((d) => d.name)
                      .join(", ");
                    return (
                      <SelectItem key={zone.zone_id} value={String(zone.zone_id)}>
                        {`${zone.name} · ${names || t("assign.zoneNoDistricts")}`}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${ids}-type`}>{t("assign.clubType")}</Label>
              <Select
                value={form.clubTypeId ? String(form.clubTypeId) : undefined}
                onValueChange={(value) => set({ clubTypeId: Number(value), replace: false })}
              >
                <SelectTrigger id={`${ids}-type`} className="w-full" aria-invalid={Boolean(typeError) || undefined}>
                  <SelectValue placeholder={t("assign.clubTypePlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {coverage.club_types.map((type) => {
                    const taken = form.zoneId
                      ? slotHolder(coverage.assignments, { kind: "ZONE", zoneId: form.zoneId, clubTypeId: type.club_type_id })
                      : null;
                    return (
                      <SelectItem key={type.club_type_id} value={String(type.club_type_id)}>
                        {taken ? t("assign.taken", { name: type.name, holder: personName(taken.user) }) : type.name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>
          {zoneError || typeError ? <ErrorLine>{zoneError ?? typeError}</ErrorLine> : null}
        </div>
      ) : null}

      {form.kind === "SECTION" && !preset.replacing ? (
        <div className="space-y-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${ids}-club`}>{t("assign.club")}</Label>
              <ClubCombobox
                id={`${ids}-club`}
                coverage={coverage}
                value={form.clubId}
                invalid={Boolean(clubError)}
                onChange={(clubId) => {
                  const sections = clubsOf(coverage.sections).find((c) => c.club_id === clubId)?.sections ?? [];
                  set({ clubId, sectionId: sections.length === 1 ? sections[0].club_section_id : null, replace: false });
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${ids}-section`}>{t("assign.section")}</Label>
              <Select
                value={form.sectionId ? String(form.sectionId) : undefined}
                onValueChange={(value) => set({ sectionId: Number(value), replace: false })}
                disabled={!form.clubId}
              >
                <SelectTrigger id={`${ids}-section`} className="w-full" aria-invalid={Boolean(sectionError) || undefined}>
                  <SelectValue placeholder={form.clubId ? t("assign.sectionPlaceholder") : t("assign.sectionFirst")} />
                </SelectTrigger>
                <SelectContent>
                  {clubSections.map((section) => {
                    const name = clubTypeName(coverage, section.club_type_id);
                    const taken = slotHolder(coverage.assignments, { kind: "SECTION", sectionId: section.club_section_id });
                    return (
                      <SelectItem key={section.club_section_id} value={String(section.club_section_id)}>
                        {taken ? t("assign.taken", { name, holder: personName(taken.user) }) : name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>
          {clubError || sectionError ? <ErrorLine>{clubError ?? sectionError}</ErrorLine> : null}
        </div>
      ) : null}

      {slot && samePerson && holder ? (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-muted px-3.5 py-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p>{t("assign.samePerson", { name: personName(holder.user), scope: slotLabel(coverage, slot, general) })}</p>
        </div>
      ) : null}

      {slot && holder && !samePerson ? (
        <div className="space-y-3 rounded-lg bg-muted px-3.5 py-3 text-sm" data-testid="coordination-slot-taken">
          <p className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>
              {holder.status === "scheduled"
                ? t.rich("assign.heldScheduled", { name: personName(holder.user), date: long(holder.start_date), b })
                : holder.end_date
                  ? t.rich("assign.heldUntil", {
                      name: personName(holder.user),
                      start: long(holder.start_date),
                      end: long(holder.end_date),
                      b,
                    })
                  : t.rich("assign.held", { name: personName(holder.user), start: long(holder.start_date), b })}
            </span>
          </p>
          <label className="flex items-start gap-2.5">
            <Checkbox
              checked={form.replace}
              onCheckedChange={(checked) => set({ replace: checked === true })}
              className="mt-0.5"
            />
            <span>
              <span className="block font-medium text-foreground">
                {t("assign.replaceLabel", { name: personName(holder.user) })}
              </span>
              <span className="block text-muted-foreground text-xs">
                {t(holder.status === "scheduled" ? "assign.replaceHintScheduled" : "assign.replaceHint")}
              </span>
            </span>
          </label>
          {occupiedError ? <ErrorLine>{occupiedError}</ErrorLine> : null}
        </div>
      ) : null}

      {form.person && conflicts.length > 0 ? (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-muted px-3.5 py-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p>
            {t("assign.directorConflict", {
              name: form.person.name,
              sections: conflicts.map((s) => sectionLabel(coverage, s)).join(", "),
            })}
          </p>
        </div>
      ) : null}

      {preview ? (
        <p className="flex items-start gap-2 text-muted-foreground text-sm" data-testid="coordination-assign-preview">
          <Layers className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{preview}</span>
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${ids}-start`}>{t("assign.start")}</Label>
          <Input
            id={`${ids}-start`}
            type="date"
            required
            value={form.start}
            onChange={(event) => set({ start: event.target.value || coverage.today })}
          />
          {form.start > coverage.today ? (
            <p className="text-muted-foreground text-xs">{t("assign.startHint")}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${ids}-end`}>{t("assign.end")}</Label>
          <Input
            id={`${ids}-end`}
            type="date"
            min={form.start}
            value={form.end}
            aria-invalid={Boolean(dateError) || undefined}
            onChange={(event) => set({ end: event.target.value })}
          />
          <p className="text-muted-foreground text-xs">{t("assign.endHint")}</p>
        </div>
      </div>
      {dateError ? <ErrorLine>{dateError}</ErrorLine> : null}

      <RoleHelp showLink={false} />

      {failure ? <ErrorLine>{failure}</ErrorLine> : null}

      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          {t("actions.cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {replacing ? t("assign.submitReplace") : t("assign.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
