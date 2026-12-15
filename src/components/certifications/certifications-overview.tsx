import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight, Info } from "lucide-react";

import { useDurationText } from "@/components/certifications/certification-header";
import type { CertificationListItem } from "@/lib/certifications/list";

/**
 * «Varias» (A2): the compact list of published certifications. With a single
 * active one the page redirects to it, so this only shows with two or more.
 */
export function CertificationsOverview({ items }: { items: CertificationListItem[] }) {
  const t = useTranslations("evaluation.certYear.certifications");
  const durationOf = useDurationText();

  return (
    <div className="space-y-3">
      <ul aria-label={t("page.listLabel")} className="divide-y overflow-hidden rounded-xl bg-card shadow-card">
        {items.map((item) => {
          const duration = durationOf(item.version);
          return (
            <li key={item.certification_id}>
              <Link
                href={`/dashboard/certifications/${item.certification_id}`}
                className="flex min-h-14 items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold text-foreground">{item.name}</span>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {item.version
                      ? t("facts.listLine", {
                          number: item.version.version_number,
                          duration: duration ?? "—",
                          modules: item.modules_count,
                          requirements: item.requirements_count,
                        })
                      : t("facts.listLineNoVersion")}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="flex items-start gap-2 text-muted-foreground text-sm">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>{t("page.listNote")}</span>
      </p>
    </div>
  );
}
