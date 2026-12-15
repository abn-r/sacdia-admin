import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ComposeSheet } from "@/components/notifications/compose-sheet";
import { requireAdminUser } from "@/lib/auth/session";
import { loadComposeSheet } from "@/lib/notifications/page-data";
import NotificationsPage from "../page";

/**
 * Direct load / refresh of /notifications/new: the list renders underneath
 * and «Nueva notificación» opens as the same sheet the intercepted route shows.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notifications.compose");
  return { title: t("title") };
}

export default async function NewNotificationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdminUser();
  const raw = await searchParams;
  const data = await loadComposeSheet(user, raw.from);
  if (!data) redirect("/dashboard/notifications");
  const t = await getTranslations("notifications.page");

  return (
    <>
      <NotificationsPage searchParams={Promise.resolve({})} />
      <ComposeSheet
        kinds={data.kinds}
        anchor={data.anchor}
        place={data.place ?? t("yourTerritory")}
        isSystem={data.isSystem}
        prefill={data.prefill}
        dismissHref="/dashboard/notifications"
      />
    </>
  );
}
