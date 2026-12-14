import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Lock, MapPin } from "lucide-react";

import { MomBoard } from "@/components/member-of-month/mom-board";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { requireAdminUser } from "@/lib/auth/session";
import { MOM_BASE } from "@/lib/reports/board-url";

import { loadMomBoard } from "./_data/board";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("memberOfMonthBoard");
  return { title: t("title") };
}

export default async function MemberOfMonthPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdminUser();
  if (!canAccessDashboardPath(user, MOM_BASE)) return <PageAccessForbidden />;

  const t = await getTranslations("memberOfMonthBoard");
  const tReports = await getTranslations("reportsBoard");
  const result = await loadMomBoard(user, await searchParams);
  if (result.status === "ok") return <MomBoard {...result.props} />;

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} />
      {result.status === "noScope" ? (
        <EmptyState icon={MapPin} title={tReports("empty.noScopeTitle")} description={tReports("empty.noScopeText")} />
      ) : result.status === "outOfScope" ? (
        <EmptyState icon={Lock} title={tReports("empty.outOfScopeTitle")} description={tReports("empty.outOfScopeText")}>
          <Button asChild variant="outline">
            <Link href={MOM_BASE}>
              <ArrowLeft aria-hidden />
              {tReports("empty.backToMine")}
            </Link>
          </Button>
        </EmptyState>
      ) : (
        <ErrorState kind={result.error.kind} {...(result.error.detail ? { detail: result.error.detail } : {})} retry />
      )}
    </div>
  );
}
