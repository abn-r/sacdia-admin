"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ArrowRightLeft, ShieldCheck } from "lucide-react";

import { useInsuranceDay } from "@/components/insurance/insurance-year-line";
import type { ClubInsuranceOverview } from "@/lib/api/insurance-coverage";

function RailBlock({
  id,
  title,
  count,
  icon: Icon,
  children,
}: {
  id: string;
  title: string;
  count: number;
  icon: typeof ShieldCheck;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="rounded-xl bg-card p-4 shadow-card">
      <h2 id={id} className="mb-2 flex items-center gap-2 font-semibold text-foreground text-sm tracking-tight">
        <Icon aria-hidden className="size-4 text-muted-foreground" />
        {title}
        {count > 0 ? (
          <span className="font-normal text-muted-foreground tabular-nums">{count}</span>
        ) : null}
      </h2>
      {children}
    </section>
  );
}

/** «Seguros libres» and «Reasignaciones» of the club, read only. */
export function CoverageClubRail({ overview }: { overview: ClubInsuranceOverview }) {
  const t = useTranslations("insurance_coverage.rail");
  const format = useFormatter();
  const day = useInsuranceDay();
  const free = overview.free_coverages;
  const moves = overview.reassignments;
  const uninsuredIn = (sectionId: number) =>
    overview.sections.find((s) => s.club_section_id === sectionId)?.counts.uninsured ?? 0;

  return (
    <div className="space-y-4" data-testid="coverage-club-rail">
      <RailBlock id="coverage-rail-free" title={t("free")} count={free.length} icon={ShieldCheck}>
        {free.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("freeEmpty")}</p>
        ) : (
          <ul className="divide-y">
            {free.map((item) => {
              const waiting = uninsuredIn(item.club_section_id);
              const parts = [
                item.left_at ? t("freeLeft", { date: day(item.left_at) }) : null,
                waiting > 0
                  ? t("freeCan", { section: item.club_type_name, count: waiting })
                  : t("freeNobody", { section: item.club_type_name }),
              ].filter((part): part is string => part !== null);
              return (
                <li key={item.insurance_assignment_id} className="py-2.5 text-sm first:pt-0 last:pb-0">
                  <p className="font-medium text-foreground">
                    {item.holder.name}
                    {item.order_folio ? (
                      <span className="font-normal text-muted-foreground tabular-nums"> · {item.order_folio}</span>
                    ) : null}
                  </p>
                  <p className="text-muted-foreground text-xs tabular-nums">
                    {t("freeFoot", {
                      list: format.list(parts, { type: "conjunction" }),
                      date: day(item.valid_until),
                    })}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </RailBlock>

      <RailBlock id="coverage-rail-moves" title={t("reassign")} count={moves.length} icon={ArrowRightLeft}>
        {moves.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {t("reassignEmpty", { year: overview.year?.label ?? "" })}
          </p>
        ) : (
          <ul className="divide-y">
            {moves.map((move) => (
              <li key={move.insurance_reassignment_request_id} className="py-2.5 text-sm first:pt-0 last:pb-0">
                <p className="text-foreground">
                  <span className="font-medium">{move.from_user_name}</span>{" "}
                  <span className="text-muted-foreground">{t("passedTo")}</span>{" "}
                  <span className="font-medium">{move.to_user_name}</span>
                </p>
                <p className="text-muted-foreground text-xs tabular-nums">
                  {move.performed_by_name
                    ? t("reassignBy", {
                        section: move.club_type_name,
                        by: move.performed_by_name,
                        date: day(move.performed_at),
                      })
                    : t("reassignAt", { section: move.club_type_name, date: day(move.performed_at) })}
                </p>
                {move.reason ? (
                  <p className="mt-0.5 text-muted-foreground text-xs">{move.reason}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </RailBlock>
    </div>
  );
}
