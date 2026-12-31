import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ReportsBoardPage } from "../_components/reports-board-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("reportsBoard");
  return { title: t("metaTitle.annual") };
}

export default async function AnnualReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <ReportsBoardPage kind="annual" searchParams={searchParams} />;
}
