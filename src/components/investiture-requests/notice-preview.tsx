"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { DetailCard } from "./detail-card";
import { firstName, type Notice } from "./notice-texts";

const LOGO_SRC = "/brand/sacdia-logo.png";

/**
 * «Lo que llega al confirmar»: the notices that go out, rebuilt from the marks
 * and the comments typed so far. The bodies are the backend's Spanish texts
 * in every locale; only the labels around them are translated.
 */
export function NoticePreview({ notices }: { notices: Notice[] }) {
  const t = useTranslations("queues.investitures.detail.preview");

  function label(notice: Notice): string {
    if (notice.id === "invested-board" || notice.id === "rejected-board") return t("toBoard");
    const name = firstName(notice.sampleName);
    if (notice.count === 1) return t("toOne", { name });
    return notice.id === "invested-person"
      ? t("toInvestedMany", { count: notice.count, name })
      : t("toRejectedMany", { count: notice.count });
  }

  const hasRejections = notices.some((notice) => notice.id === "rejected-person");

  return (
    <DetailCard id="investiture-preview-heading" title={t("title")}>
      <div aria-live="polite" className="flex flex-col gap-3 px-4 py-3.5">
        {notices.length === 0 ? (
          <p className="text-[13px] text-muted-foreground leading-[18px]">{t("empty")}</p>
        ) : (
          <>
            {notices.map((notice) => (
              <div key={notice.id}>
                <p className="mb-1.5 text-muted-foreground text-xs leading-4">{label(notice)}</p>
                <div className="flex items-start gap-2.5 rounded-xl bg-muted px-3 py-2.5">
                  <Image
                    src={LOGO_SRC}
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    className="mt-0.5 size-4 shrink-0 rounded-[3px] object-contain"
                  />
                  <div className="flex min-w-0 flex-col gap-0.5 text-[13px] leading-[18px]">
                    <b className="font-semibold">{notice.title}</b>
                    <span className="break-words">{notice.body}</span>
                  </div>
                </div>
              </div>
            ))}
            {hasRejections ? (
              <p className="text-[13px] text-muted-foreground leading-[18px]">{t("rejectNote")}</p>
            ) : null}
          </>
        )}
      </div>
    </DetailCard>
  );
}
