"use client";

import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  Award,
  CalendarX2,
  CheckCircle2,
  ClipboardCheck,
  FilePen,
  FileSearch,
  Minus,
  Send,
  TrendingUp,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  ENROLLMENT_STATUS_TONE,
  type ChipTone,
  type EnrollmentStatus,
} from "@/lib/certifications/enrollment-status";
import type { RequirementStatus } from "@/lib/certifications/enrollments";

type ChipVariant = "secondary" | "soft-info" | "soft-warning" | "soft-success" | "soft-destructive";

const TONE_VARIANT: Record<ChipTone, ChipVariant> = {
  muted: "secondary",
  info: "soft-info",
  warning: "soft-warning",
  success: "soft-success",
  error: "soft-destructive",
};

const STATUS_ICON: Record<EnrollmentStatus, LucideIcon> = {
  ENROLLED: UserPlus,
  IN_PROGRESS: TrendingUp,
  READY_FOR_CLOSEOUT: ClipboardCheck,
  SUBMITTED_FOR_FINAL_REVIEW: FileSearch,
  CHANGES_REQUESTED: AlertTriangle,
  APPROVED: CheckCircle2,
  CERTIFIED: Award,
  WITHDRAWN: UserMinus,
  EXPIRED: CalendarX2,
};

const REQUIREMENT: Record<RequirementStatus, { tone: ChipTone; icon: LucideIcon }> = {
  NOT_STARTED: { tone: "muted", icon: Minus },
  DRAFT: { tone: "muted", icon: FilePen },
  SUBMITTED: { tone: "info", icon: Send },
  CHANGES_REQUESTED: { tone: "warning", icon: AlertTriangle },
  APPROVED: { tone: "success", icon: CheckCircle2 },
};

/** A state as a tinted chip with its icon; the word carries the meaning, never the color alone. */
export function CertChip({
  tone,
  icon: Icon,
  label,
  className,
}: {
  tone: ChipTone;
  icon: LucideIcon;
  label: string;
  className?: string;
}) {
  return (
    <Badge variant={TONE_VARIANT[tone]} data-tone={tone} {...(className ? { className } : {})}>
      <Icon aria-hidden />
      {label}
    </Badge>
  );
}

/** The current state of an enrollment (mockup `E.chip`). */
export function EnrollmentStatusChip({ status, className }: { status: EnrollmentStatus; className?: string }) {
  const t = useTranslations("evaluation.certYear.certifications.status");
  return (
    <CertChip
      tone={ENROLLMENT_STATUS_TONE[status]}
      icon={STATUS_ICON[status]}
      label={t(status)}
      {...(className ? { className } : {})}
    />
  );
}

/** The state of one requirement (Sin empezar, Borrador, Enviado, Con cambios, Aprobado). */
export function RequirementStatusChip({ status }: { status: RequirementStatus }) {
  const t = useTranslations("evaluation.certYear.certifications.requirementStatus");
  const { tone, icon } = REQUIREMENT[status];
  return <CertChip tone={tone} icon={icon} label={t(status)} />;
}
