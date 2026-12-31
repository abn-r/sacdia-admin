import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Lock, MapPin } from "lucide-react";

import { ReportsBoard } from "@/components/reports/board/reports-board";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import type { ReportKind } from "@/lib/api/reports-delivery";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { REPORTS_BASE } from "@/lib/reports/board-url";

import { loadReportsBoard } from "../_data/board";

type Query = Record<string, string | string[] | undefined>;

/** Server shell of the three Reportes boards (monthly, quarterly, annual). */
export async function ReportsBoardPage({ kind, searchParams }: { kind: ReportKind; searchParams: Promise<Query> }) {
  const user = await requireAdminUser();
  const allowed =
    canAccessDashboardPath(user, REPORTS_BASE.monthly) &&
    (kind === "monthly" || canViewScreen(user, kind === "quarterly" ? "reports-quarterly" : "reports-annual"));
  if (!allowed) return <PageAccessForbidden />;

  const t = await getTranslations("reportsBoard");
  const result = await loadReportsBoard(user, kind, await searchParams);

  if (result.status === "ok") return <ReportsBoard {...result.props} />;

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} />
      {result.status === "noScope" ? (
        <EmptyState icon={MapPin} title={t("empty.noScopeTitle")} description={t("empty.noScopeText")} />
      ) : result.status === "outOfScope" ? (
        <EmptyState icon={Lock} title={t("empty.outOfScopeTitle")} description={t("empty.outOfScopeText")}>
          <Button asChild variant="outline">
            <Link href={REPORTS_BASE[kind]}>
              <ArrowLeft aria-hidden />
              {t("empty.backToMine")}
            </Link>
          </Button>
        </EmptyState>
      ) : (
        <ErrorState kind={result.error.kind} {...(result.error.detail ? { detail: result.error.detail } : {})} retry />
      )}
    </div>
  );
}
