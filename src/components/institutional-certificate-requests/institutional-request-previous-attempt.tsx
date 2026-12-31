"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { InstitutionalRequestProof } from "@/components/institutional-certificate-requests/institutional-request-proof";
import { applicantNameOf } from "@/components/institutional-certificate-requests/institutional-request-model";
import { useFormatDate } from "@/lib/format-locale";
import type {
  InstitutionalCertificateRequestDetail,
  InstitutionalRequestPredecessor,
} from "@/lib/api/institutional-certificate-requests";

/**
 * "Intento anterior": the rejected attempt this request follows, with who
 * rejected it, when and why, and a sheet to see the file that attempt carried.
 */
export function InstitutionalRequestPreviousAttempt({
  request,
  predecessor,
}: {
  request: InstitutionalCertificateRequestDetail;
  predecessor: InstitutionalRequestPredecessor;
}) {
  const t = useTranslations("institutional_certificate_requests.detail.previous");
  const tState = useTranslations("institutional_certificate_requests.detail.state");
  const formatDate = useFormatDate();
  const [open, setOpen] = useState(false);
  const rejectedOn = predecessor.reviewed_at ? formatDate(predecessor.reviewed_at) : "—";
  const count = Math.max(1, request.attempt - 1);

  return (
    <section aria-labelledby="gm-previous" className="rounded-xl bg-card p-4 shadow-card">
      <h2 id="gm-previous" className="font-semibold text-sm tracking-tight">
        {t("title")}
      </h2>
      <div className="mt-2 flex flex-col gap-2 text-sm">
        <p className="text-muted-foreground text-xs">
          {predecessor.reviewed_by_name
            ? t("meta", { count, date: rejectedOn, name: predecessor.reviewed_by_name })
            : t("metaNoName", { count, date: rejectedOn })}
        </p>
        <p className="whitespace-pre-wrap">
          {predecessor.decision_reason ? `«${predecessor.decision_reason}»` : t("noReason")}
        </p>
        <Button type="button" variant="link" className="h-auto self-start p-0" onClick={() => setOpen(true)}>
          {t("seeFile")}
        </Button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
          <SheetHeader className="gap-1 border-b px-5 pt-4 pb-4">
            <p className="pr-10 text-muted-foreground text-xs">{t("sheetContext")}</p>
            <SheetTitle className="font-semibold text-lg tracking-tight">{applicantNameOf(request)}</SheetTitle>
            <SheetDescription>
              {t("sheetSub", { class: predecessor.class_name, date: rejectedOn })}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
            <InstitutionalRequestProof
              batchId={predecessor.batch_id ?? request.batch_id}
              fileId={predecessor.file_id}
              fileName={predecessor.file_name}
              memberName={applicantNameOf(request)}
              fileType={predecessor.file_type}
              uploadedAt={predecessor.uploaded_at ?? request.submitted_at}
              navigationKey={`previous-${predecessor.request_id}`}
            />
            {predecessor.decision_reason ? (
              <div className="rounded-lg bg-muted px-3 py-2.5 text-sm">
                <p className="text-muted-foreground text-xs">{tState("reasonReceived")}</p>
                <p className="mt-0.5 whitespace-pre-wrap">«{predecessor.decision_reason}»</p>
              </div>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}
