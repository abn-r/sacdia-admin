import type { ReactNode } from "react";
import { Info, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** One quiet explanatory line with an icon (mockup `.f-quiet`): no box, no stripe. */
export function QuietNote({
  children,
  icon: Icon = Info,
  className,
}: {
  children: ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <p data-slot="quiet-note" className={cn("flex items-start gap-2 text-sm text-muted-foreground", className)}>
      <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
