"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AlertCircle, Layers } from "lucide-react";

import { useCoordinationErrorMessage } from "@/components/coordination/coordination-errors";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import {
  backfillCoordinatorAssignments,
  buildCoordinatorAssignmentPayload,
  createCoordinatorAssignment,
  extractCoordinationConflictReason,
  type CoordinationFieldCoverage,
  type CoordinatorBackfillResult,
} from "@/lib/api/coordination";
import { useRoleLabel } from "@/lib/auth/role-labels";
import { directorConflicts, generalSuggestion, personName, sectionLabel } from "@/lib/coordination/coverage";
import { cn } from "@/lib/utils";

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

/**
 * «Asignar todo el campo a…» (ex «Migrar coordinadores…»). The dry run of the
 * backfill proposes who; the people of the field with the role and no
 * assignment are the options; directors of a section of the field are
 * disabled (whole field = every section).
 */
export function CoordinationSuggestDialog({
  coverage,
  open,
  onClose,
  onChanged,
}: {
  coverage: CoordinationFieldCoverage;
  open: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="sm:max-w-lg">
        {open ? <SuggestBody coverage={coverage} onClose={onClose} onChanged={onChanged} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function SuggestBody({
  coverage,
  onClose,
  onChanged,
}: {
  coverage: CoordinationFieldCoverage;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("coordination");
  const roleLabel = useRoleLabel();
  const errorMessage = useCoordinationErrorMessage();
  const ids = useId();
  const fieldId = coverage.local_field.local_field_id;
  const people = generalSuggestion(coverage) ?? [];
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [preview, setPreview] = useState<CoordinatorBackfillResult | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const request = useRef(0);

  const conflictsOf = (sectionIds: number[]) => directorConflicts(sectionIds, coverage.sections);

  const load = useCallback(async () => {
    const id = ++request.current;
    setStatus("loading");
    try {
      const result = await backfillCoordinatorAssignments(fieldId, true);
      if (id !== request.current) return;
      setPreview(result);
      setStatus("ready");
    } catch {
      if (id !== request.current) return;
      setStatus("error");
    }
  }, [fieldId]);

  useEffect(() => {
    void load();
  }, [load]);

  const proposed = preview?.created[0]?.user_id ?? null;
  const fallback = people.find((p) => p.director_section_ids.length === 0)?.user_id ?? null;
  const chosen = picked ?? (proposed && people.some((p) => p.user_id === proposed) ? proposed : fallback);
  const chosenPerson = people.find((p) => p.user_id === chosen) ?? null;

  async function apply() {
    if (!chosenPerson) return;
    setSaving(true);
    setFailure(null);
    const name = personName(chosenPerson);
    try {
      if (chosenPerson.user_id === proposed) {
        // The backfill applies exactly the person its dry run proposed.
        await backfillCoordinatorAssignments(fieldId, false);
      } else {
        await createCoordinatorAssignment(
          fieldId,
          buildCoordinatorAssignmentPayload({ userId: chosenPerson.user_id, assignmentType: "GENERAL" }),
        );
      }
      toast.success(t("toast.generalAssigned", { name }));
      onClose();
      await onChanged();
    } catch (error) {
      // Someone took the whole-field slot meanwhile: this dialog has no
      // «Reemplazar», so close it and reload the field to show the holder.
      if (extractCoordinationConflictReason(error) === "general_slot_taken") {
        toast.error(t("suggest.generalTaken"));
        onClose();
        await onChanged();
        return;
      }
      setFailure(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const counts = coverage.summary;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("suggest.title")}</DialogTitle>
        <DialogDescription>{coverage.local_field.name}</DialogDescription>
      </DialogHeader>

      {status === "loading" ? (
        <div className="space-y-2" role="status" aria-busy="true">
          <span className="sr-only">{t("suggest.loading")}</span>
          <Skeleton className="h-5 w-3/4 rounded-md" />
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
        </div>
      ) : status === "error" ? (
        <ErrorState variant="inline" title={t("suggest.loadError")} onRetry={() => void load()} />
      ) : people.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("suggest.nobody")}</p>
      ) : (
        <div className="space-y-4 text-sm">
          <p className="text-foreground">{t("suggest.intro", { count: people.length })}</p>
          <RadioGroup value={chosen ?? ""} onValueChange={setPicked} aria-label={t("suggest.personLabel")} className="gap-3">
            {people.map((person) => {
              const conflicts = conflictsOf(person.director_section_ids);
              const id = `${ids}-${person.user_id}`;
              return (
                <label
                  key={person.user_id}
                  htmlFor={id}
                  className={cn("flex items-start gap-2.5", conflicts.length ? "opacity-60" : "cursor-pointer")}
                >
                  <RadioGroupItem id={id} value={person.user_id} disabled={conflicts.length > 0} className="mt-0.5" />
                  <span className="min-w-0">
                    <span className="block font-medium text-foreground">
                      {personName(person)}
                      {person.user_id === proposed ? (
                        <span className="ml-2 font-normal text-muted-foreground text-xs">{t("suggest.proposed")}</span>
                      ) : null}
                    </span>
                    <span className="block text-muted-foreground text-xs">
                      {[person.email, roleLabel(person.role_name)].filter(Boolean).join(" · ")}
                    </span>
                    {conflicts.length > 0 ? (
                      <span className="mt-0.5 flex items-center gap-1 text-warning text-xs">
                        <AlertCircle className="size-3" aria-hidden />
                        {t("assign.personDirects", {
                          sections: conflicts.map((s) => sectionLabel(coverage, s)).join(", "),
                        })}
                      </span>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </RadioGroup>
          <p className="flex items-start gap-2 text-muted-foreground">
            <Layers className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {counts.without > 0
                ? t.rich("suggest.previewGap", { total: counts.sections, count: counts.without, b })
                : t.rich("suggest.preview", { total: counts.sections, b })}
            </span>
          </p>
        </div>
      )}

      {failure ? (
        <p role="alert" className="text-destructive text-sm">
          {failure}
        </p>
      ) : null}

      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          {t("actions.cancel")}
        </Button>
        <Button
          type="button"
          loading={saving}
          disabled={status !== "ready" || !chosenPerson}
          onClick={() => void apply()}
        >
          {t("suggest.submit")}
        </Button>
      </DialogFooter>
    </>
  );
}
