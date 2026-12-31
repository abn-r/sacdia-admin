import { notFound, redirect } from "next/navigation";

import { ApiError } from "@/lib/api/client";
import { getAdminAnnualReport, type AdminAnnualReport } from "@/lib/api/reports";
import { requireAdminUser } from "@/lib/auth/session";
import { sectionReportHref } from "@/lib/reports/board-url";
import { formatPeriodParam } from "@/lib/reports/period";

/** Old link to an annual report by id: lands on the section's report for that year. */
export default async function LegacyAnnualReportRedirect({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminUser();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  let report: AdminAnnualReport;
  try {
    report = await getAdminAnnualReport(id);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }
  redirect(
    sectionReportHref(
      report.club_section_id,
      "annual",
      formatPeriodParam({ kind: "annual", yearId: report.ecclesiastical_year_id }),
    ),
  );
}
