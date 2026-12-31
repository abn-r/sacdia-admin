"use client";

import Link from "next/link";
import { AlertCircle, Info, Key, MapPin, ServerOff, ShieldAlert, Clock, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { isScopeMissingError, type ApiErrorInfo } from "@/lib/api/error-code";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/shared/refresh-button";

type ErrorKind =
  | "auth"
  | "forbidden"
  | "bad-request"
  | "not-found"
  | "rate-limited"
  | "server";

function classifyError(error: ApiErrorInfo): ErrorKind {
  if (error.status === 401) return "auth";
  if (error.status === 403) return "forbidden";
  if (error.status === 400) return "bad-request";
  if (error.status === 404) return "not-found";
  if (error.status === 429) return "rate-limited";
  return "server";
}

const KIND_ICON = {
  auth: Key,
  forbidden: ShieldAlert,
  "bad-request": AlertCircle,
  "not-found": SearchX,
  "rate-limited": Clock,
  server: ServerOff,
} as const;

const KIND_DESCRIPTION = {
  auth: "authDescription",
  forbidden: "forbiddenDescription",
  "bad-request": "badRequestDescription",
  "not-found": "notFoundDescription",
  "rate-limited": "rateLimitedDescription",
  server: "serverDescription",
} as const;

interface OperationsDashboardErrorProps {
  /** Built with `toApiErrorInfo`: an ApiError instance loses its status as a prop. */
  error: ApiErrorInfo;
}

/**
 * Inicio when the dashboard read fails (the page renders the «Inicio» header
 * above). A missing scope is a setup gap, not a failure: it explains how to get
 * one. Any other failure says what happened, offers a retry and reminds that
 * the queues stay in the side menu.
 */
export function OperationsDashboardError({ error }: OperationsDashboardErrorProps) {
  const t = useTranslations("dashboardHub.operations.errors");
  const tHome = useTranslations("dashboardHub.home.error");

  if (isScopeMissingError(error)) {
    return (
      <EmptyState icon={MapPin} title={t("scopeMissingTitle")} description={t("scopeMissingDescription")} />
    );
  }

  const kind = classifyError(error);
  const Icon = KIND_ICON[kind];

  return (
    <div className="space-y-3">
      <section role="alert" className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Icon className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
          <div className="min-w-0 flex-1 space-y-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">{tHome("title")}</h2>
            <p className="text-sm text-muted-foreground">{t(KIND_DESCRIPTION[kind])}</p>
            {error.message ? <p className="text-xs text-muted-foreground/80">{error.message}</p> : null}
            {kind === "auth" ? (
              <Button variant="outline" size="sm" asChild>
                <Link href="/login">{t("goToLogin")}</Link>
              </Button>
            ) : (
              <RefreshButton className="mt-0" />
            )}
          </div>
        </div>
      </section>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {tHome("note")}
      </p>
    </div>
  );
}
