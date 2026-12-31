import { notFound, redirect } from "next/navigation";

import { ApiError } from "@/lib/api/client";
import { getMonthlyReport, type MonthlyReport } from "@/lib/api/monthly-reports";
import { requireAdminUser } from "@/lib/auth/session";
import { sectionReportHref } from "@/lib/reports/board-url";
import { formatPeriodParam } from "@/lib/reports/period";

/** Old link to a monthly report by id: lands on the section's report for that month. */
export default async function LegacyMonthlyReportRedirect({ params }: { params: Promise<{ reportId: string }> }) {
  await requireAdminUser();
  const { reportId } = await params;
  if (!reportId.trim()) notFound();

  let report: MonthlyReport;
  try {
    report = await getMonthlyReport(reportId.trim());
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }
  const sectionId = report.club_enrollment?.club_section_id;
  if (!sectionId) notFound();
  redirect(sectionReportHref(sectionId, "monthly", formatPeriodParam({ kind: "monthly", year: report.year, month: report.month })));
}
