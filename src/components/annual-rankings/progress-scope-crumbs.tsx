import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";

export type ProgressCrumb = {
  key: string;
  label: string;
  /** Absent on the current level. */
  href?: string;
};

/**
 * Territory path of «Progreso anual» from the actor's root to the level on
 * screen. Each ancestor goes back up; the last one is the current level.
 */
export function ProgressScopeCrumbs({ crumbs }: { crumbs: readonly ProgressCrumb[] }) {
  const t = useTranslations("evaluation.progress.annual");
  if (crumbs.length === 0) return null;
  return (
    <nav aria-label={t("crumbsLabel")}>
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={crumb.key} className="flex items-center gap-1">
              {index > 0 ? <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden /> : null}
              {crumb.href && !last ? (
                <Link
                  href={crumb.href}
                  className="rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current={last ? "location" : undefined} className="font-medium text-foreground">
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
