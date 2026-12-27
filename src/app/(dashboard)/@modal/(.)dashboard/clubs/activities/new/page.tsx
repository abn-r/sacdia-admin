import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActivityModal } from "@/components/activities/activity-modal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("activities.view");
  return { title: t("newActivity") };
}

export default async function NewActivityModal({
  searchParams,
}: {
  searchParams: Promise<{ club?: string | string[]; section?: string | string[] }>;
}) {
  return <ActivityModal searchParams={await searchParams} />;
}
