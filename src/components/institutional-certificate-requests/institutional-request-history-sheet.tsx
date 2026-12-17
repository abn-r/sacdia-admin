"use client";

import { useTranslations } from "next-intl";
import { CheckCircle2, Send, XCircle } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { applicantNameOf } from "@/components/institutional-certificate-requests/institutional-request-model";
import { useFormatDateTime } from "@/lib/format-locale";
import { cn } from "@/lib/utils";
import type { InstitutionalCertificateRequestDetail } from "@/lib/api/institutional-certificate-requests";

const ACTION_ICON = {
  REQUEST_SUBMITTED: Send,
  REQUEST_APPROVED: CheckCircle2,
  REQUEST_REJECTED: XCircle,
} as const;

/**
 * Every event of the request, the latest first, with who did it and the
 * comment or reason they left. The page itself only says the current state.
 */
export function InstitutionalRequestHistorySheet({
  request,
  open,
  onOpenChange,
}: {
  request: InstitutionalCertificateRequestDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("institutional_certificate_requests.detail.history");
  const formatDateTime = useFormatDateTime();
  const events = [...(request.events ?? [])].reverse();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="gap-1 border-b px-5 pt-4 pb-4">
          <p className="pr-10 text-muted-foreground text-xs">{t("context")}</p>
          <SheetTitle className="font-semibold text-lg tracking-tight">{applicantNameOf(request)}</SheetTitle>
          <SheetDescription>{t("sub", { class: request.class_name, count: events.length })}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {events.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("empty")}</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {events.map((event, index) => {
                const known = event.action in ACTION_ICON;
                const Icon = known ? ACTION_ICON[event.action as keyof typeof ACTION_ICON] : Send;
                const action = t.has(`actions.${event.action}` as "actions.REQUEST_SUBMITTED")
                  ? t(`actions.${event.action}` as "actions.REQUEST_SUBMITTED")
                  : event.action;
                return (
                  <li
                    key={event.event_id}
                    className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-0.5 text-sm"
                  >
                    <Icon
                      className={cn("mt-0.5 size-4", index === 0 ? "text-foreground" : "text-muted-foreground")}
                      aria-hidden="true"
                    />
                    <span className={cn("font-medium", index !== 0 && "text-muted-foreground")}>
                      {event.performed_by_name ? t("by", { action, name: event.performed_by_name }) : action}
                    </span>
                    <time dateTime={event.created_at} className="col-start-2 text-muted-foreground text-xs tabular-nums">
                      {formatDateTime(event.created_at)}
                    </time>
                    {event.comment ? (
                      <p className="col-start-2 mt-1 rounded-lg bg-muted px-3 py-2 text-muted-foreground">
                        «{event.comment}»
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
