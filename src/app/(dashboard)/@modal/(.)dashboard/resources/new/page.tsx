import { getTranslations } from "next-intl/server";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { UploadSheet } from "@/components/resources/upload-sheet";
import { requireAdminUser } from "@/lib/auth/session";
import { loadUploadSheet } from "@/lib/resources/page-data";

/** «Subir recurso» over the library (intercepted route): one side sheet. */
export default async function NewResourceModal() {
  const user = await requireAdminUser();
  const data = await loadUploadSheet(user);
  if (!data) {
    const t = await getTranslations("ops.resources.upload");
    return <FormModalForbidden title={t("title")} />;
  }
  return <UploadSheet {...data} />;
}
