"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Clock, RefreshCw, Send, RotateCcw, type LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { historyEvents, itemTitle } from "@/components/certificate-bulk-imports/certificate-batch-model";
import { useCertificateDates } from "@/components/certificate-bulk-imports/certificate-dates";
import { formatUserName } from "@/components/certificate-bulk-imports/helpers";
import type { CertificateBulkImportBatch, CertificateBulkImportEvent } from "@/lib/api/certificate-bulk-imports";
import { cn } from "@/lib/utils";

const bold = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;

const ICON: Record<string, { icon: LucideIcon; tone: string }> = {
  BATCH_SUBMITTED: { icon: Send, tone: "text-muted-foreground" },
  ITEM_APPROVED: { icon: CheckCircle2, tone: "text-success" },
  ITEM_REJECTED: { icon: RotateCcw, tone: "text-warning" },
  ITEM_RESUBMITTED: { icon: RefreshCw, tone: "text-info" },
};

/** Side sheet with what happened in the batch, newest first: author, action in words, date, comment. */
export function CertificateBatchHistory({
  batch,
  contentLabel,
  filesLabel,
  open,
  onOpenChange,
}: {
  batch: CertificateBulkImportBatch;
  /** «2 especialidades y 1 clase», built by the page. */
  contentLabel: string;
  /** «3 archivos», built by the page. */
  filesLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("certificate_bulk_imports.history");
  const dates = useCertificateDates();
  const events = historyEvents(batch.events ?? []);
  const items = batch.items ?? [];
  const titleOf = (event: CertificateBulkImportEvent) => {
    const item = items.find((candidate) => candidate.item_id === event.item_id);
    return item ? itemTitle(item) : "—";
  };
  const memberName = formatUserName(batch.user);
  const who = (event: CertificateBulkImportEvent, member: boolean) =>
    event.performed_by?.name?.trim() || (member ? memberName : t("reviewer"));

  function sentence(event: CertificateBulkImportEvent): ReactNode {
    switch (event.action) {
      case "BATCH_SUBMITTED":
        return t.rich("sent", { who: who(event, true), content: contentLabel, files: filesLabel, b: bold });
      case "ITEM_APPROVED":
        return event.comment
          ? t.rich("approvedComment", { who: who(event, false), title: titleOf(event), comment: event.comment, b: bold })
          : t.rich("approved", { who: who(event, false), title: titleOf(event), b: bold });
      case "ITEM_REJECTED":
        return t.rich("rejected", {
          who: who(event, false),
          title: titleOf(event),
          reason: event.comment ?? "",
          b: bold,
        });
      default:
        return t.rich("resent", { who: who(event, true), title: titleOf(event), b: bold });
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b p-5 pr-14">
          <SheetTitle className="font-semibold text-base tracking-tight">{t("title")}</SheetTitle>
          <SheetDescription>
            {memberName}
            {batch.member_club?.club_name ? ` · ${batch.member_club.club_name}` : ""}
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {events.length === 0 ? (
            <p className="flex items-center gap-2 text-muted-foreground text-sm">
              <Clock className="size-4" aria-hidden="true" />
              {t("empty")}
            </p>
          ) : (
            <ol className="flex flex-col gap-4">
              {events.map((event) => {
                const { icon: Icon, tone } = ICON[event.action] ?? ICON.BATCH_SUBMITTED;
                return (
                  <li key={event.event_id} className="flex items-start gap-3">
                    <Icon className={cn("mt-0.5 size-4 shrink-0", tone)} aria-hidden="true" />
                    <span className="min-w-0 text-sm">
                      {sentence(event)}
                      <small className="mt-0.5 block text-muted-foreground text-xs">{dates.moment(event.created_at)}</small>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
