import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DashboardNotFound } from "./dashboard-not-found";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shared.shell.errors");
  return { title: t("notFoundTitle") };
}

export default function DashboardNotFoundPage() {
  return <DashboardNotFound />;
}
