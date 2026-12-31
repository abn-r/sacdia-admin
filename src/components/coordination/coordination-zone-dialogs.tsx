"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AlertCircle } from "lucide-react";

import { useCoordinationErrorMessage } from "@/components/coordination/coordination-errors";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  createCoordinationZone,
  setCoordinationZoneDistricts,
  updateCoordinationZone,
  type CoordinationDistrict,
  type CoordinationFieldCoverage,
  type CoordinationZone,
} from "@/lib/api/coordination";
import { activeZones, personName, zoneName, zoneView } from "@/lib/coordination/coverage";
import { cn } from "@/lib/utils";

type Common = {
  coverage: CoordinationFieldCoverage;
  onClose: () => void;
  onChanged: () => Promise<void>;
};

function FailureLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-destructive text-sm">
      {message}
    </p>
  );
}

/** Districts of the field as a multiselect; those in another active zone are disabled with «En Zona Sur». */
function DistrictChecklist({
  coverage,
  zoneId,
  value,
  onChange,
}: {
  coverage: CoordinationFieldCoverage;
  zoneId: number | null;
  value: number[];
  onChange: (ids: number[]) => void;
}) {
  const t = useTranslations("coordination.zoneForm");
  const tz = useTranslations("coordination.zone");
  const ids = useId();
  const districts = [...coverage.districts].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="space-y-2">
      <span id={`${ids}-label`} className="font-medium text-sm leading-none">
        {t("districts")}
      </span>
      <div role="group" aria-labelledby={`${ids}-label`} className="max-h-64 divide-y overflow-y-auto rounded-lg border">
        {districts.map((district) => {
          const taken = district.zone_id !== null && district.zone_id !== zoneId;
          const checked = value.includes(district.district_id);
          const id = `${ids}-${district.district_id}`;
          return (
            <label
              key={district.district_id}
              htmlFor={id}
              className={cn("flex items-center gap-3 px-3.5 py-2.5 text-sm", taken ? "opacity-60" : "cursor-pointer")}
            >
              <Checkbox
                id={id}
                checked={checked && !taken}
                disabled={taken}
                onCheckedChange={(next) =>
                  onChange(
                    next === true
                      ? [...value, district.district_id]
                      : value.filter((d) => d !== district.district_id),
                  )
                }
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground">{district.name}</span>
                <span className="block text-muted-foreground text-xs tabular-nums">
                  {tz("counts", { clubs: district.clubs, sections: district.sections })}
                </span>
              </span>
              {taken ? <Badge variant="secondary">{t("inZone", { zone: zoneName(coverage, district.zone_id) })}</Badge> : null}
            </label>
          );
        })}
      </div>
      <p className="text-muted-foreground text-xs">{t("districtsHint")}</p>
    </div>
  );
}

export function CoordinationCreateZoneDialog({ coverage, districtIds, onClose, onChanged }: Common & { districtIds: number[] | null }) {
  return (
    <Dialog open={districtIds !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="sm:max-w-lg">
        {districtIds !== null ? (
          <CreateZoneForm coverage={coverage} initial={districtIds} onClose={onClose} onChanged={onChanged} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function CreateZoneForm({ coverage, initial, onClose, onChanged }: Common & { initial: number[] }) {
  const t = useTranslations("coordination");
  const errorMessage = useCoordinationErrorMessage();
  const ids = useId();
  const [name, setName] = useState("");
  const [districts, setDistricts] = useState<number[]>(initial);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [nameInvalid, setNameInvalid] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameInvalid(true);
      setFailure(t("zoneForm.nameRequired"));
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      await createCoordinationZone(coverage.local_field.local_field_id, { name: trimmed, district_ids: districts });
      toast.success(t("toast.zoneCreated", { name: trimmed, count: districts.length }));
      onClose();
      await onChanged();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("zoneForm.createTitle")}</DialogTitle>
        <DialogDescription>{coverage.local_field.name}</DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor={`${ids}-name`}>{t("zoneForm.name")}</Label>
        <Input
          id={`${ids}-name`}
          value={name}
          maxLength={100}
          autoComplete="off"
          placeholder={t("zoneForm.namePlaceholder")}
          aria-invalid={nameInvalid || undefined}
          onChange={(event) => {
            setName(event.target.value);
            setNameInvalid(false);
          }}
        />
      </div>
      <DistrictChecklist coverage={coverage} zoneId={null} value={districts} onChange={setDistricts} />
      <p className="text-muted-foreground text-sm">{t("zoneForm.createHint")}</p>
      <FailureLine message={failure} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          {t("actions.cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {t("zoneForm.createSubmit")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CoordinationRenameZoneDialog({ coverage, zone, onClose, onChanged }: Common & { zone: CoordinationZone | null }) {
  return (
    <Dialog open={zone !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        {zone ? <RenameForm coverage={coverage} zone={zone} onClose={onClose} onChanged={onChanged} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({ zone, onClose, onChanged }: Common & { zone: CoordinationZone }) {
  const t = useTranslations("coordination");
  const errorMessage = useCoordinationErrorMessage();
  const ids = useId();
  const [name, setName] = useState(zone.name);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFailure(t("zoneForm.nameRequired"));
      return;
    }
    if (trimmed === zone.name) {
      onClose();
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      await updateCoordinationZone(zone.zone_id, { name: trimmed });
      toast.success(t("toast.zoneRenamed", { name: trimmed }));
      onClose();
      await onChanged();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("zoneForm.renameTitle")}</DialogTitle>
        <DialogDescription>{zone.name}</DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor={`${ids}-name`}>{t("zoneForm.name")}</Label>
        <Input id={`${ids}-name`} value={name} maxLength={100} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </div>
      <FailureLine message={failure} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          {t("actions.cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {t("zoneForm.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CoordinationZoneDistrictsDialog({ coverage, zone, onClose, onChanged }: Common & { zone: CoordinationZone | null }) {
  return (
    <Dialog open={zone !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="sm:max-w-lg">
        {zone ? <ZoneDistrictsForm coverage={coverage} zone={zone} onClose={onClose} onChanged={onChanged} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ZoneDistrictsForm({ coverage, zone, onClose, onChanged }: Common & { zone: CoordinationZone }) {
  const t = useTranslations("coordination");
  const errorMessage = useCoordinationErrorMessage();
  const [districts, setDistricts] = useState<number[]>(zone.district_ids);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const removed = zone.district_ids.filter((id) => !districts.includes(id));
  const added = districts.filter((id) => !zone.district_ids.includes(id));
  const nameOf = (id: number) => coverage.districts.find((d) => d.district_id === id)?.name ?? "";
  const holders = [
    ...new Set(
      zoneView(coverage, zone)
        .slots.filter((row) => row.holder)
        .map((row) => personName(row.holder!.user)),
    ),
  ];
  const lostSections = removed.reduce(
    (total, id) => total + (coverage.districts.find((d) => d.district_id === id)?.sections ?? 0),
    0,
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (removed.length === 0 && added.length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      await setCoordinationZoneDistricts(zone.zone_id, districts);
      const bits: string[] = [];
      if (added.length) bits.push(t("toast.added", { names: added.map(nameOf).join(", ") }));
      if (removed.length) bits.push(t("toast.removed", { names: removed.map(nameOf).join(", ") }));
      toast.success(t("toast.zoneDistricts", { zone: zone.name, changes: bits.join(t("toast.and")) }));
      onClose();
      await onChanged();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("zoneForm.districtsTitle", { zone: zone.name })}</DialogTitle>
        <DialogDescription>{coverage.local_field.name}</DialogDescription>
      </DialogHeader>
      <DistrictChecklist coverage={coverage} zoneId={zone.zone_id} value={districts} onChange={setDistricts} />
      {removed.length > 0 ? (
        <p className="flex items-start gap-2 text-muted-foreground text-sm" data-testid="coordination-districts-impact">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            {holders.length > 0
              ? t("zoneForm.impactHolders", {
                  districts: removed.map(nameOf).join(", "),
                  people: holders.join(", "),
                  count: lostSections,
                })
              : t("zoneForm.impactFree", { districts: removed.map(nameOf).join(", "), count: lostSections })}
          </span>
        </p>
      ) : null}
      <FailureLine message={failure} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          {t("actions.cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {t("zoneForm.districtsSubmit")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** A free district: into an active zone, or «Nueva zona…» with it. */
export function CoordinationAddToZoneDialog({
  coverage,
  district,
  onClose,
  onChanged,
  onNewZone,
}: Common & { district: CoordinationDistrict | null; onNewZone: (districtId: number) => void }) {
  return (
    <Dialog open={district !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        {district ? (
          <AddToZoneForm
            coverage={coverage}
            district={district}
            onClose={onClose}
            onChanged={onChanged}
            onNewZone={onNewZone}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AddToZoneForm({
  coverage,
  district,
  onClose,
  onChanged,
  onNewZone,
}: Common & { district: CoordinationDistrict; onNewZone: (districtId: number) => void }) {
  const t = useTranslations("coordination");
  const errorMessage = useCoordinationErrorMessage();
  const ids = useId();
  const zones = activeZones(coverage);
  const [choice, setChoice] = useState<string>(zones[0] ? String(zones[0].zone_id) : "new");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (choice === "new") {
      onNewZone(district.district_id);
      return;
    }
    const zone = zones.find((z) => String(z.zone_id) === choice);
    if (!zone) return;
    setSaving(true);
    setFailure(null);
    try {
      await setCoordinationZoneDistricts(zone.zone_id, [...zone.district_ids, district.district_id]);
      toast.success(t("toast.districtAdded", { district: district.name, zone: zone.name }));
      onClose();
      await onChanged();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("zoneForm.addTitle", { district: district.name })}</DialogTitle>
        <DialogDescription>{t("zone.counts", { clubs: district.clubs, sections: district.sections })}</DialogDescription>
      </DialogHeader>
      <RadioGroup value={choice} onValueChange={setChoice} aria-label={t("zoneForm.zone")} className="gap-3">
        {zones.map((zone) => {
          const id = `${ids}-${zone.zone_id}`;
          const names = coverage.districts
            .filter((d) => zone.district_ids.includes(d.district_id))
            .map((d) => d.name)
            .join(", ");
          return (
            <label key={zone.zone_id} htmlFor={id} className="flex cursor-pointer items-start gap-2.5 text-sm">
              <RadioGroupItem id={id} value={String(zone.zone_id)} className="mt-0.5" />
              <span>
                <span className="block font-medium text-foreground">{zone.name}</span>
                <span className="block text-muted-foreground text-xs">{names || t("zone.noDistricts")}</span>
              </span>
            </label>
          );
        })}
        <label htmlFor={`${ids}-new`} className="flex cursor-pointer items-start gap-2.5 text-sm">
          <RadioGroupItem id={`${ids}-new`} value="new" className="mt-0.5" />
          <span>
            <span className="block font-medium text-foreground">{t("zoneForm.newZone")}</span>
            <span className="block text-muted-foreground text-xs">{t("zoneForm.newZoneHint", { district: district.name })}</span>
          </span>
        </label>
      </RadioGroup>
      <FailureLine message={failure} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          {t("actions.cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {t("zoneForm.continue")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Deactivate (its districts become free) or activate (it comes back without districts). */
export function CoordinationToggleZoneDialog({ coverage, zone, onClose, onChanged }: Common & { zone: CoordinationZone | null }) {
  const t = useTranslations("coordination");
  const errorMessage = useCoordinationErrorMessage();

  let description = "";
  if (zone?.active) {
    const view = zoneView(coverage, zone);
    const live = view.slots.filter((row) => row.inForce).length;
    const liveIds = new Set(view.slots.filter((row) => row.inForce).map((row) => row.holder!.assignment_id));
    const lost = view.sections.filter(
      (s) => s.covered_by.length > 0 && s.covered_by.every((id) => liveIds.has(id)),
    ).length;
    const freed = t("zoneToggle.freed", { count: zone.district_ids.length });
    const access =
      live === 0
        ? t("zoneToggle.nobody")
        : t(coverage.general ? "zoneToggle.liveOnlyAll" : "zoneToggle.liveNobody", { live, count: lost });
    description = `${freed} ${access} ${t("zoneToggle.reversible")}`;
  } else if (zone) {
    description = t("zoneToggle.activateText");
  }

  async function confirm() {
    if (!zone) return;
    try {
      await updateCoordinationZone(zone.zone_id, { active: !zone.active });
    } catch (error) {
      throw new Error(errorMessage(error));
    }
    if (zone.active) {
      const names = coverage.districts.filter((d) => zone.district_ids.includes(d.district_id)).map((d) => d.name);
      toast.success(
        names.length
          ? t("toast.zoneDeactivated", { zone: zone.name, districts: names.join(", ") })
          : t("toast.zoneDeactivatedEmpty", { zone: zone.name }),
      );
    } else {
      toast.success(t("toast.zoneActivated", { zone: zone.name }));
    }
    await onChanged();
  }

  return (
    <ConfirmDialog
      open={zone !== null}
      onOpenChange={(next) => (next ? undefined : onClose())}
      tone={zone?.active ? "destructive" : "default"}
      title={
        zone ? t(zone.active ? "zoneToggle.deactivateTitle" : "zoneToggle.activateTitle", { zone: zone.name }) : ""
      }
      description={description}
      confirmLabel={zone?.active ? t("zoneToggle.deactivate") : t("zoneToggle.activate")}
      cancelLabel={t("actions.cancel")}
      onConfirm={confirm}
    />
  );
}
