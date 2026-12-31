import { CheckCircle2, ChevronDown, Flag, Lock, Pencil, UserPlus, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import type { CamporeePhase } from "@/lib/api/camporees";
import { cn } from "@/lib/utils";

export const PHASE_VISUAL: Record<CamporeePhase, { icon: LucideIcon; intent: StatusIntent }> = {
  preparation: { icon: Pencil, intent: "neutral" },
  registration_open: { icon: UserPlus, intent: "info" },
  registration_closed: { icon: Lock, intent: "warning" },
  in_progress: { icon: Flag, intent: "progress-1" },
  finished: { icon: CheckCircle2, intent: "success" },
};

export interface CamporeePhaseChipProps {
  phase: CamporeePhase;
  size?: "xs" | "sm" | "default";
  className?: string;
}

/** Tinted phase chip (icon + label). Plain in lists; see CamporeePhaseButton for the detail header. */
export function CamporeePhaseChip({ phase, size = "sm", className }: CamporeePhaseChipProps) {
  const t = useTranslations("camporees.phase");
  const { icon, intent } = PHASE_VISUAL[phase];
  return <StatusBadge intent={intent} icon={icon} size={size} label={t(`label.${phase}`)} className={className} />;
}

/** Chip rendered as a button (opens the phases sheet). Pass the handlers from the owner. */
export function CamporeePhaseChipButton({
  phase,
  className,
  ...buttonProps
}: CamporeePhaseChipProps & Omit<React.ComponentProps<"button">, "children" | "type">) {
  const t = useTranslations("camporees.phase");
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={t("chipAria", { phase: t(`label.${phase}`) })}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      {...buttonProps}
    >
      <CamporeePhaseChip phase={phase} size="default" />
      <ChevronDown className="size-3 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}
