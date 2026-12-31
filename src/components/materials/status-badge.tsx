import { useTranslations } from "next-intl";
import { Banknote, Check, Clock, Package, XCircle, type LucideIcon } from "lucide-react";
import { StatusBadge as SystemStatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import type { MaterialEstado } from "@/lib/types/materials";

const STATUS: Record<MaterialEstado, { intent: StatusIntent; icon: LucideIcon }> = {
  en_revision: { intent: "warning", icon: Clock },
  aprobada: { intent: "info", icon: Check },
  pagada: { intent: "success", icon: Banknote },
  entregada: { intent: "success", icon: Package },
  cancelada: { intent: "neutral", icon: XCircle },
};

interface StatusBadgeProps {
  estado: MaterialEstado;
  className?: string;
}

/** The CURRENT state of a material order (never the list of states). */
export function StatusBadge({ estado, className }: StatusBadgeProps) {
  const t = useTranslations("materials.order.states");
  const status = STATUS[estado];

  return (
    <SystemStatusBadge
      intent={status?.intent ?? "neutral"}
      icon={status?.icon ?? null}
      label={status ? t(estado) : estado}
      {...(className ? { className } : {})}
    />
  );
}
