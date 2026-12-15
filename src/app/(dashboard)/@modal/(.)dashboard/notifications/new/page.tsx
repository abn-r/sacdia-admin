import { getTranslations } from "next-intl/server";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { ComposeSheet } from "@/components/notifications/compose-sheet";
import { requireAdminUser } from "@/lib/auth/session";
import { loadComposeSheet } from "@/lib/notifications/page-data";

/** «Nueva notificación» over the list (intercepted route): one side sheet. */
export default async function NewNotificationModal({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdminUser();
  const raw = await searchParams;
  const data = await loadComposeSheet(user, raw.from);
  const t = await getTranslations("notifications");

  if (!data) {
    return <FormModalForbidden title={t("compose.title")} />;
  }

  return (
    <ComposeSheet
      kinds={data.kinds}
      anchor={data.anchor}
      place={data.place ?? t("page.yourTerritory")}
      isSystem={data.isSystem}
      prefill={data.prefill}
    />
  );
}
