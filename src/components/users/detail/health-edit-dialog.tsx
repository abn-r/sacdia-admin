"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CatalogMultiSelect } from "@/components/users/detail/catalog-multi-select";
import {
  getUserHealthFromClient,
  listHealthCatalogsFromClient,
  saveUserAllergiesFromClient,
  saveUserDiseasesFromClient,
  saveUserMedicinesFromClient,
  updateUserProfileFromClient,
  type HealthCatalogItem,
  type HealthCatalogs,
  type StoredHealth,
} from "@/lib/api/user-profile";
import {
  BLOOD_TYPES,
  buildAllergiesPayload,
  buildDiseasesPayload,
  buildMedicinesPayload,
  normalizeBloodType,
  SEVERITY_LEVELS,
  sameEntries,
  type BloodTypeValue,
  type OtherEntry,
  type SeverityLevel,
} from "@/lib/users/health-payload";

const UNSET = "__unset__";

interface HealthEditDialogProps {
  userId: string;
  fullName: string;
  /** The blood type as the detail payload carries it (`O_POSITIVE`, `O+`, null). */
  bloodType: string | null | undefined;
}

type Loaded = { catalogs: HealthCatalogs; stored: StoredHealth };
type Load = { kind: "loading" } | { kind: "error" } | ({ kind: "ready" } & Loaded);

/**
 * «Editar» of Salud y emergencia: blood type plus allergies, conditions and
 * medications picked from the catalogs. Each `PUT` replaces the active set, so
 * the stored severity, year and dose of an entry that stays selected travel
 * back with it. Only the sets that changed are sent.
 */
export function HealthEditButton({ userId, fullName, bloodType }: HealthEditDialogProps) {
  const t = useTranslations("people.userDetail.healthEdit");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={t("actionLabel")}
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden="true" />
        {t("action")}
      </Button>
      {open ? (
        <HealthEditDialog
          open={open}
          onOpenChange={setOpen}
          userId={userId}
          fullName={fullName}
          bloodType={bloodType}
        />
      ) : null}
    </>
  );
}

function HealthEditDialog({
  open,
  onOpenChange,
  userId,
  fullName,
  bloodType,
}: HealthEditDialogProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("people.userDetail.healthEdit");
  const router = useRouter();

  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<
    ({ attempt: number } & ({ failed: true } | Loaded)) | null
  >(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listHealthCatalogsFromClient(), getUserHealthFromClient(userId)]).then(
      ([catalogs, stored]) => {
        if (!cancelled) setResult({ attempt, catalogs, stored });
      },
      () => {
        if (!cancelled) setResult({ attempt, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  const load: Load =
    !result || result.attempt !== attempt
      ? { kind: "loading" }
      : "failed" in result
        ? { kind: "error" }
        : { kind: "ready", catalogs: result.catalogs, stored: result.stored };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-semibold tracking-tight">{t("title")}</DialogTitle>
          <DialogDescription>{t("description", { name: fullName })}</DialogDescription>
        </DialogHeader>
        {load.kind === "loading" ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("loading")}
          </p>
        ) : load.kind === "error" ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-destructive">
              {t("loadError")}
            </p>
            <Button type="button" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
              {t("retry")}
            </Button>
          </div>
        ) : (
          <HealthForm
            userId={userId}
            bloodType={bloodType}
            catalogs={load.catalogs}
            stored={load.stored}
            onCancel={() => onOpenChange(false)}
            onSaved={() => {
              onOpenChange(false);
              router.refresh();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Text of the stored "other" entry, or "" when the person has none. */
function storedOtherText(rows: readonly { other_text?: string | null }[]): string {
  return rows.find((row) => row.other_text)?.other_text ?? "";
}

function otherIdOf(catalog: readonly HealthCatalogItem[]): number | null {
  return catalog.find((item) => item.isOther)?.id ?? null;
}

function otherEntry(id: number | null, text: string): OtherEntry | null {
  return id === null ? null : { id, text };
}

function HealthForm({
  userId,
  bloodType,
  catalogs,
  stored,
  onCancel,
  onSaved,
}: {
  userId: string;
  bloodType: string | null | undefined;
  catalogs: HealthCatalogs;
  stored: StoredHealth;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("people.userDetail.healthEdit");
  const initialBlood = useMemo(() => normalizeBloodType(bloodType), [bloodType]);
  const [blood, setBlood] = useState<BloodTypeValue | "">(initialBlood);
  const [allergyIds, setAllergyIds] = useState<number[]>(() => stored.allergies.map((a) => a.allergy_id));
  const [diseaseIds, setDiseaseIds] = useState<number[]>(() => stored.diseases.map((d) => d.disease_id));
  const [medicineIds, setMedicineIds] = useState<number[]>(() => stored.medicines.map((m) => m.medicine_id));
  const [severity, setSeverity] = useState<Record<number, SeverityLevel>>({});
  const [allergyOther, setAllergyOther] = useState(() => storedOtherText(stored.allergies));
  const [medicineOther, setMedicineOther] = useState(() => storedOtherText(stored.medicines));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allergyNames = useMemo(
    () => new Map(catalogs.allergies.map((item) => [item.id, item.name])),
    [catalogs.allergies],
  );
  const storedSeverity = useMemo(
    () => new Map(stored.allergies.map((row) => [row.allergy_id, row.severity])),
    [stored.allergies],
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    const allergyOtherId = otherIdOf(catalogs.allergies);
    const medicineOtherId = otherIdOf(catalogs.medicines);
    if (
      (allergyOtherId !== null && allergyIds.includes(allergyOtherId) && !allergyOther.trim()) ||
      (medicineOtherId !== null && medicineIds.includes(medicineOtherId) && !medicineOther.trim())
    ) {
      setError(t("otherRequired"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      const allergies = buildAllergiesPayload(
        allergyIds,
        stored.allergies,
        severity,
        otherEntry(allergyOtherId, allergyOther),
      );
      const diseases = buildDiseasesPayload(diseaseIds, stored.diseases);
      const medicines = buildMedicinesPayload(
        medicineIds,
        stored.medicines,
        otherEntry(medicineOtherId, medicineOther),
      );
      const before = {
        allergies: buildAllergiesPayload(
          stored.allergies.map((a) => a.allergy_id),
          stored.allergies,
          {},
          otherEntry(allergyOtherId, storedOtherText(stored.allergies)),
        ),
        diseases: buildDiseasesPayload(stored.diseases.map((d) => d.disease_id), stored.diseases),
        medicines: buildMedicinesPayload(
          stored.medicines.map((m) => m.medicine_id),
          stored.medicines,
          otherEntry(medicineOtherId, storedOtherText(stored.medicines)),
        ),
      };
      const saves: Promise<void>[] = [];
      if (blood !== "" && blood !== initialBlood) {
        saves.push(updateUserProfileFromClient(userId, { blood }));
      }
      if (!sameEntries(allergies.allergies, before.allergies.allergies)) {
        saves.push(saveUserAllergiesFromClient(userId, allergies));
      }
      if (!sameEntries(diseases.diseases, before.diseases.diseases)) {
        saves.push(saveUserDiseasesFromClient(userId, diseases));
      }
      if (!sameEntries(medicines.medicines, before.medicines.medicines)) {
        saves.push(saveUserMedicinesFromClient(userId, medicines));
      }
      const outcomes = await Promise.allSettled(saves);
      if (outcomes.some((outcome) => outcome.status === "rejected")) {
        setError(t("saveFailed"));
        setPending(false);
        return;
      }
      toast.success(t("saved"));
      onSaved();
    } catch {
      setError(t("saveFailed"));
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <div className="space-y-2">
        <Label htmlFor="health-blood">{t("blood")}</Label>
        <Select
          value={blood === "" ? UNSET : blood}
          onValueChange={(next) => setBlood(next === UNSET ? "" : (next as BloodTypeValue))}
          disabled={pending}
        >
          <SelectTrigger id="health-blood" className="w-full text-base md:text-sm">
            <SelectValue placeholder={t("bloodUnset")} />
          </SelectTrigger>
          <SelectContent>
            {initialBlood === "" ? <SelectItem value={UNSET}>{t("bloodUnset")}</SelectItem> : null}
            {BLOOD_TYPES.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <CatalogMultiSelect
        label={t("allergies")}
        options={catalogs.allergies}
        value={allergyIds}
        onChange={setAllergyIds}
        otherLabel={t("otherAllergy")}
        otherText={allergyOther}
        onOtherTextChange={setAllergyOther}
        disabled={pending}
      />
      {allergyIds.length > 0 ? (
        <ul className="grid gap-2 rounded-lg bg-muted/50 p-3">
          {allergyIds.map((id) => {
            const isOther = id === otherIdOf(catalogs.allergies);
            const name = (isOther && allergyOther.trim()) || (allergyNames.get(id) ?? String(id));
            const current = severity[id] ?? storedSeverity.get(id) ?? "leve";
            return (
              <li key={id} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-sm">{name}</span>
                <Select
                  value={current}
                  onValueChange={(next) =>
                    setSeverity((prev) => ({ ...prev, [id]: next as SeverityLevel }))
                  }
                  disabled={pending}
                >
                  <SelectTrigger
                    aria-label={t("severity", { name })}
                    size="sm"
                    className="w-32 shrink-0 text-base md:text-sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEVERITY_LEVELS.map((level) => (
                      <SelectItem key={level} value={level}>
                        {t(`severityLevels.${level}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </li>
            );
          })}
        </ul>
      ) : null}

      <CatalogMultiSelect
        label={t("diseases")}
        options={catalogs.diseases}
        value={diseaseIds}
        onChange={setDiseaseIds}
        disabled={pending}
      />
      <CatalogMultiSelect
        label={t("medicines")}
        options={catalogs.medicines}
        value={medicineIds}
        onChange={setMedicineIds}
        otherLabel={t("otherMedicine")}
        otherText={medicineOther}
        onOtherTextChange={setMedicineOther}
        disabled={pending}
      />

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" loading={pending}>
          {t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
