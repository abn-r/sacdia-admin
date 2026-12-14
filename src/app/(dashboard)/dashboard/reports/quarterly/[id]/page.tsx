import { notFound, redirect } from "next/navigation";

import { ApiError } from "@/lib/api/client";
import { getAdminQuarterlyReport, type AdminQuarterlyReport } from "@/lib/api/reports";
import { requireAdminUser } from "@/lib/auth/session";
import { sectionReportHref } from "@/lib/reports/board-url";
import { formatPeriodParam } from "@/lib/reports/period";

/** Old link to a quarterly report by id: lands on the section's report for that quarter. */
export default async function LegacyQuarterlyReportRedirect({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminUser();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  let report: AdminQuarterlyReport;
  try {
    report = await getAdminQuarterlyReport(id);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }
  if (!report.ecclesiastical_year_id) notFound();
  redirect(
    sectionReportHref(
      report.club_section_id,
      "quarterly",
      formatPeriodParam({ kind: "quarterly", yearId: report.ecclesiastical_year_id, quarter: report.quarter }),
    ),
  );
}
