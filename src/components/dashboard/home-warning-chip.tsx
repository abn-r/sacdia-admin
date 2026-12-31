import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";

/**
 * Inicio's one warning state as a tinted chip with icon and text: «Atrasado,
 * N días», «Con brecha», «No operativo». Hue comes from the `soft-warning`
 * badge tokens, so it reads in light and graphite dark.
 */
export function HomeWarningChip({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <Badge variant="soft-warning" className="shrink-0">
      <Icon aria-hidden />
      {label}
    </Badge>
  );
}
