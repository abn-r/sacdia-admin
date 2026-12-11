import { useId, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Card of an Inicio block: title and muted meta on one line, body, optional foot. */
export function HomeCard({
  id,
  title,
  meta,
  children,
  foot,
  className,
}: {
  /** Anchor target (a foot link scrolls here). */
  id?: string;
  title: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
  className?: string;
}) {
  const headingId = useId();
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("scroll-mt-20 rounded-2xl border bg-card p-5 shadow-card sm:p-6", className)}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={headingId} className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {meta ? <p className="text-sm text-muted-foreground">{meta}</p> : null}
      </div>
      {children}
      {foot ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
          {foot}
        </div>
      ) : null}
    </section>
  );
}
