import { LogoMark } from "@/components/clubs/detail/logo-mark";
import { reportSectionIdentity } from "@/lib/periodic-reports/report-sections";
import type { PeriodicReportSection } from "@/lib/api/reports";

/** Section logo (at its own shape) and name of a periodic report row. */
export function ReportSectionLabel({
  report,
}: {
  report: {
    club_section?: PeriodicReportSection | null;
    computed_data?: Parameters<typeof reportSectionIdentity>[0]["computed_data"];
  };
}) {
  const section = reportSectionIdentity(report);
  if (!section) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <LogoMark src={section.logoSrc} size={16} />
      {section.name}
    </span>
  );
}
