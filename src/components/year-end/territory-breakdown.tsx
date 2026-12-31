"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { YearEndBreakdownUnion, YearEndTotals } from "@/lib/api/year-end";
import { cn } from "@/lib/utils";

type Figure = (totals: YearEndTotals) => number;

const TRIGGER =
  "flex w-full items-center justify-between gap-3 rounded-md text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** One union with its local fields under it, opened on demand. */
function UnionRow({
  node,
  value,
  note,
}: {
  node: YearEndBreakdownUnion;
  value: Figure;
  note?: (totals: YearEndTotals) => string | null;
}) {
  const t = useTranslations("year_end.breakdown");
  const [open, setOpen] = useState(false);
  const unionNote = note?.(node.totals) ?? null;
  return (
    <li>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className={cn(TRIGGER, "py-1.5")}>
          <span className="flex min-w-0 items-center gap-1.5">
            <ChevronDown
              className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", !open && "-rotate-90")}
              aria-hidden
            />
            <span className="truncate text-foreground">{node.union.name}</span>
            {node.is_actor_anchor ? <span className="shrink-0 text-muted-foreground text-xs">{t("anchor")}</span> : null}
          </span>
          <span className="flex shrink-0 items-baseline gap-2">
            {unionNote ? <span className="text-muted-foreground text-xs tabular-nums">{unionNote}</span> : null}
            <span className="font-medium text-foreground tabular-nums">{value(node.totals)}</span>
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="mb-1 ml-5 divide-y border-l pl-3">
            {node.local_fields.map((field) => {
              const fieldNote = note?.(field.totals) ?? null;
              return (
                <li key={field.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                  <span className="min-w-0 truncate text-muted-foreground">{field.name}</span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    {fieldNote ? <span className="text-muted-foreground text-xs tabular-nums">{fieldNote}</span> : null}
                    <span className="text-foreground tabular-nums">{value(field.totals)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

/**
 * «Por territorio» under a consequence: closed by default, unions ordered by
 * the figure (largest first), each union opening its local fields.
 */
export function TerritoryBreakdown({
  unions,
  value,
  note,
}: {
  unions: readonly YearEndBreakdownUnion[];
  value: Figure;
  note?: (totals: YearEndTotals) => string | null;
}) {
  const t = useTranslations("year_end.breakdown");
  const [open, setOpen] = useState(false);
  if (unions.length === 0) return null;
  const ordered = [...unions]
    .map((node) => ({
      ...node,
      local_fields: [...node.local_fields].sort(
        (a, b) => value(b.totals) - value(a.totals) || a.name.localeCompare(b.name, "es"),
      ),
    }))
    .sort((a, b) => value(b.totals) - value(a.totals) || a.union.name.localeCompare(b.union.name, "es"));
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t pt-2">
      <CollapsibleTrigger className={cn(TRIGGER, "py-1")}>
        <span className="font-medium text-primary">{t("toggle")}</span>
        <span className="flex items-center gap-1 text-muted-foreground text-xs">
          {t("unions", { count: unions.length })}
          <ChevronDown className={cn("size-3.5 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-1 divide-y">
          {ordered.map((node) => (
            <UnionRow key={node.union.id} node={node} value={value} note={note} />
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
