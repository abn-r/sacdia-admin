import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuditLogsViewer } from "@/components/audit/audit-logs-viewer";
import { requireAdminUser } from "@/lib/auth/session";
import { canViewScreen } from "@/lib/auth/screen-catalog";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.audit");
  return { title: t("title") };
}

export default async function ConfigurationAuditPage() {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "admin-system-audit")) {
    redirect("/dashboard");
  }

  // The viewer owns the header (its finding line comes from the counts) and reads its filters from the URL.
  return (
    <Suspense fallback={null}>
      <AuditLogsViewer />
    </Suspense>
  );
}
