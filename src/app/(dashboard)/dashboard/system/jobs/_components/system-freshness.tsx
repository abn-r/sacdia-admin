"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSystemText } from "./system-text";

/** «Actualizado a las 10:42» + the button that reloads every block of the page. */
export function SystemFreshness() {
  const { t, clock, now } = useSystemText();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center gap-3">
      <span className="text-muted-foreground text-sm tabular-nums">
        {t("updatedAt", { time: clock(now.toISOString()) })}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => startTransition(() => router.refresh())}
      >
        <RefreshCw className={pending ? "size-4 animate-spin" : "size-4"} aria-hidden />
        {pending ? t("refreshing") : t("refresh")}
      </Button>
    </div>
  );
}
