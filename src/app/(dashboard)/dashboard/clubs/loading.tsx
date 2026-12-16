import { getTranslations } from "next-intl/server";

import { ClubsListSkeleton } from "@/components/clubs/list/list-skeleton";

export default async function Loading() {
  const t = await getTranslations("clubs.list");
  return <ClubsListSkeleton label={t("loading")} />;
}
