"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useState } from "react";
import * as Sentry from "@sentry/nextjs";
import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("shared.shell.errors");
  const router = useRouter();
  // Captured once at mount so the "at" time does not change between renders.
  const [at] = useState(() => new Date());

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  // `reset` alone renders the same failed server payload again.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <ErrorState
      title={t("crashTitle")}
      description={t("crashDescription")}
      onRetry={retry}
      detail={{ code: 500, at, ref: error.digest }}
      actions={
        <Button variant="outline" asChild>
          <Link href="/dashboard">{t("goHome")}</Link>
        </Button>
      }
    />
  );
}
