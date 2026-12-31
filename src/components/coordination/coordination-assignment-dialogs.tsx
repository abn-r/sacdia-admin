"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { useCoordinationErrorMessage } from "@/components/coordination/coordination-errors";
import { useCoordinationDates, useSinceText } from "@/components/coordination/coordination-ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  endCoordinatorAssignment,
  updateCoordinatorAssignment,
  type CoordinationAssignment,
  type CoordinationFieldCoverage,
} from "@/lib/api/coordination";
import { assignmentLabel, personName, sectionsLostOnEnd } from "@/lib/coordination/coverage";

/** «Terminar» fixes the end date (today or another day); a scheduled one is withdrawn. */
export function CoordinationTerminateDialog({
  coverage,
  assignment,
  onClose,
  onChanged,
}: {
  coverage: CoordinationFieldCoverage;
  assignment: CoordinationAssignment | null;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  return (
    <AlertDialog open={assignment !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <AlertDialogContent>
        {assignment ? (
          <TerminateBody coverage={coverage} assignment={assignment} onClose={onClose} onChanged={onChanged} />
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function TerminateBody({
  coverage,
  assignment,
  onClose,
  onChanged,
}: {
  coverage: CoordinationFieldCoverage;
  assignment: CoordinationAssignment;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("coordination");
  const errorMessage = useCoordinationErrorMessage();
  const { long } = useCoordinationDates();
  const ids = useId();
  const today = coverage.today;
  const minDate = assignment.start_date > today ? assignment.start_date : today;
  const [when, setWhen] = useState<"today" | "date">("today");
  const [date, setDate] = useState(assignment.end_date && assignment.end_date >= minDate ? assignment.end_date : minDate);
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const name = personName(assignment.user);
  const scope = assignmentLabel(coverage, assignment, t("scope.general"));
  const scheduled = assignment.status === "scheduled";

  let impact: string;
  const lost = sectionsLostOnEnd(coverage, assignment);
  if (lost === 0) impact = t("terminate.impactNone");
  else if (assignment.assignment_type === "GENERAL") impact = t("terminate.impactGeneral", { count: lost });
  else if (coverage.general) impact = t("terminate.impactOnlyAll", { count: lost });
  else impact = t("terminate.impactNobody", { count: lost });

  async function confirm(event: React.MouseEvent) {
    event.preventDefault();
    const end = scheduled || when === "today" ? today : date;
    if (!end || end < today) {
      setFailure(t("terminate.errorDate"));
      return;
    }
    setWorking(true);
    setFailure(null);
    try {
      await endCoordinatorAssignment(assignment.assignment_id, scheduled ? undefined : end);
      toast.success(
        scheduled
          ? t("toast.withdrawn", { name })
          : end === today
            ? t("toast.ended", { name, scope })
            : t("toast.endsOn", { name, scope, date: long(end) }),
      );
      onClose();
      await onChanged();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {scheduled ? t("terminate.withdrawTitle", { name }) : t("terminate.title", { name })}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {scheduled
            ? t("terminate.withdrawText", { scope, date: long(assignment.start_date) })
            : t("terminate.text", { scope, impact })}
        </AlertDialogDescription>
      </AlertDialogHeader>

      {scheduled ? null : (
        <RadioGroup
          value={when}
          onValueChange={(value) => setWhen(value as "today" | "date")}
          aria-label={t("terminate.whenLabel")}
          className="gap-3"
        >
          <label htmlFor={`${ids}-today`} className="flex items-start gap-2.5 text-sm">
            <RadioGroupItem id={`${ids}-today`} value="today" className="mt-0.5" />
            <span>
              <span className="block font-medium text-foreground">{t("terminate.today", { date: long(today) })}</span>
              <span className="block text-muted-foreground text-xs">{t("terminate.todayHint")}</span>
            </span>
          </label>
          <div className="flex flex-wrap items-start gap-2.5 text-sm">
            <RadioGroupItem id={`${ids}-date`} value="date" className="mt-0.5" />
            <label htmlFor={`${ids}-date`} className="min-w-0 flex-1">
              <span className="block font-medium text-foreground">{t("terminate.other")}</span>
              <span className="block text-muted-foreground text-xs">{t("terminate.otherHint")}</span>
            </label>
            <Input
              type="date"
              aria-label={t("terminate.dateLabel")}
              min={minDate}
              value={date}
              onFocus={() => setWhen("date")}
              onChange={(event) => setDate(event.target.value)}
              className="w-auto"
            />
          </div>
        </RadioGroup>
      )}

      {failure ? (
        <p role="alert" className="text-destructive text-sm">
          {failure}
        </p>
      ) : null}

      <AlertDialogFooter>
        <AlertDialogCancel disabled={working}>{t("actions.cancel")}</AlertDialogCancel>
        <AlertDialogAction variant="destructive-solid" loading={working} onClick={confirm}>
          {scheduled ? t("terminate.withdrawConfirm") : t("terminate.confirm")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}

export function CoordinationEditDatesDialog({
  coverage,
  assignment,
  onClose,
  onChanged,
}: {
  coverage: CoordinationFieldCoverage;
  assignment: CoordinationAssignment | null;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  return (
    <Dialog open={assignment !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        {assignment ? (
          <EditDatesForm coverage={coverage} assignment={assignment} onClose={onClose} onChanged={onChanged} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function EditDatesForm({
  coverage,
  assignment,
  onClose,
  onChanged,
}: {
  coverage: CoordinationFieldCoverage;
  assignment: CoordinationAssignment;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("coordination");
  const errorMessage = useCoordinationErrorMessage();
  const since = useSinceText();
  const ids = useId();
  const [start, setStart] = useState(assignment.start_date.slice(0, 10));
  const [end, setEnd] = useState(assignment.end_date?.slice(0, 10) ?? "");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const name = personName(assignment.user);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!start) {
      setFailure(t("assign.errors.start"));
      return;
    }
    if (end && end < start) {
      setFailure(t("assign.errors.dates"));
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      await updateCoordinatorAssignment(assignment.assignment_id, { start_date: start, end_date: end || null });
      toast.success(t("toast.datesSaved", { name, dates: since({ start_date: start, end_date: end || null }) }));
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
        <DialogTitle>{t("editDates.title")}</DialogTitle>
        <DialogDescription>
          {`${name} · ${assignmentLabel(coverage, assignment, t("scope.general"))}`}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${ids}-start`}>{t("assign.start")}</Label>
          <Input id={`${ids}-start`} type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${ids}-end`}>{t("assign.end")}</Label>
          <Input id={`${ids}-end`} type="date" min={coverage.today} value={end} onChange={(e) => setEnd(e.target.value)} />
          <p className="text-muted-foreground text-xs">{t("assign.endHint")}</p>
        </div>
      </div>
      {failure ? (
        <p role="alert" className="text-destructive text-sm">
          {failure}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          {t("actions.cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {t("editDates.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
