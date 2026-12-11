import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PageHeaderBreadcrumb {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  /** Omit on detail pages whose hero already carries the h1; breadcrumbs still render. */
  title?: string;
  /** Optional mark before the title in the same row (e.g. a club type logo). */
  titleLeading?: React.ReactNode;
  description?: React.ReactNode;
  breadcrumbs?: PageHeaderBreadcrumb[];
  children?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  titleLeading,
  description,
  breadcrumbs,
  children,
  actions,
  className,
}: PageHeaderProps) {
  const t = useTranslations("shared.pageHeader");
  const rightSlot = actions ?? children;

  return (
    <header className={cn("space-y-3", className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav
          aria-label={t("breadcrumbNav")}
          className="flex flex-wrap items-center gap-1 text-muted-foreground text-xs"
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <div key={`${crumb.label}-${idx}`} className="flex items-center gap-1">
                {idx > 0 && <ChevronRight className="size-3 opacity-50" aria-hidden />}
                {crumb.href && !isLast ? (
                  <Link href={crumb.href} className="transition-colors hover:text-foreground">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={cn(isLast && "text-foreground/80")}>{crumb.label}</span>
                )}
              </div>
            );
          })}
        </nav>
      )}

      {(title || rightSlot) && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          {title ? (
            <div className="min-w-0 space-y-1">
              {titleLeading ? (
                <div className="flex items-center gap-3">
                  <span className="flex shrink-0 items-center">{titleLeading}</span>
                  <h1 className="font-semibold text-2xl text-foreground tracking-tight">{title}</h1>
                </div>
              ) : (
                <h1 className="font-semibold text-2xl text-foreground tracking-tight">{title}</h1>
              )}
              {description && <p className="max-w-prose text-muted-foreground text-sm">{description}</p>}
            </div>
          ) : null}
          {rightSlot && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{rightSlot}</div>}
        </div>
      )}
    </header>
  );
}
