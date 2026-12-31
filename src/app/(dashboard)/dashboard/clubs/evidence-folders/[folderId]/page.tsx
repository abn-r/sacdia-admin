import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EvidenceFolderReview } from "@/components/annual-folders/evidence-folder-review";
import { hasCapability } from "@/lib/auth/permission-utils";
import { requireAdminUser } from "@/lib/auth/session";

type PageParams = Promise<{ folderId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("annual_folders.pageFolders");
  return { title: t("titleDetail") };
}

export default async function ClubsEvidenceFolderDetailPage({
  params,
}: {
  params: PageParams;
}) {
  const { folderId } = await params;
  // Redirects to login/logout by itself when there is no admin session.
  const currentUser = await requireAdminUser();

  return (
    <EvidenceFolderReview
      folderId={folderId}
      canEvaluate={hasCapability(currentUser, "folders.evaluate")}
      canConfirmUnion={hasCapability(currentUser, "folders.confirm_union")}
    />
  );
}
