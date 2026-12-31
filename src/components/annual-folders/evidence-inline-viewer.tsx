"use client";

import { ChevronLeft, ChevronRight, FileImage, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { PdfEvidenceViewer } from "@/components/annual-folders/pdf-evidence-viewer";
import type { FolderEvidence } from "@/lib/api/annual-folders";
import { cn } from "@/lib/utils";

export type EvidenceKind = "image" | "pdf" | "other";

function searchText(evidence: FolderEvidence): string {
  return `${evidence.file_name ?? ""} ${evidence.file_url ?? ""}`.toLowerCase();
}

/** Kind of an evidence from its file name or URL. */
export function evidenceKind(evidence: FolderEvidence): EvidenceKind {
  const text = searchText(evidence);
  if (/\.(png|jpe?g|webp|gif|bmp|svg)(?:$|[?#\s])/i.test(text)) return "image";
  if (/\.pdf(?:$|[?#\s])/i.test(text)) return "pdf";
  return "other";
}

interface EvidenceInlineViewerProps {
  evidences: readonly FolderEvidence[];
  index: number;
  onIndexChange: (index: number) => void;
  /** Rendered under the viewer (the reviewer note of the shown evidence). */
  children?: React.ReactNode;
}

/**
 * Large view of one evidence inside the panel, with a strip of thumbnails.
 * Evidences are only SEEN: there is no download and no «open original» link.
 * Arrow keys are handled by the page, not here.
 */
export function EvidenceInlineViewer({
  evidences,
  index,
  onIndexChange,
  children,
}: EvidenceInlineViewerProps) {
  const t = useTranslations("evaluation.evidence.review.viewer");
  const total = evidences.length;
  const safeIndex = Math.min(Math.max(index, 0), Math.max(total - 1, 0));
  const current = evidences[safeIndex];
  if (!current) return null;

  const kind = evidenceKind(current);
  const name = current.file_name ?? t("noName");
  const step = (delta: number) => onIndexChange((safeIndex + delta + total) % total);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="min-w-0 flex-1 truncate font-medium text-[13px] text-foreground">{name}</span>
        <span className="whitespace-nowrap tabular-nums">
          {t("position", { current: safeIndex + 1, total })}
          <span className="max-lg:hidden">
            {" · "}
            <kbd className="rounded border px-1 font-sans">←</kbd> <kbd className="rounded border px-1 font-sans">→</kbd>
          </span>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("previous")}
          disabled={total <= 1}
          onClick={() => step(-1)}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("next")}
          disabled={total <= 1}
          onClick={() => step(1)}
        >
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>

      <div
        className={cn(
          "overflow-hidden rounded-lg border bg-muted/30",
          kind !== "pdf" &&
            "flex min-h-[220px] max-h-[min(48vh,440px)] items-center justify-center sm:min-h-[260px]",
        )}
        data-testid="evidence-stage"
      >
        {kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element -- presigned evidence URL, shown whole (object-contain)
          <img
            src={current.file_url}
            alt={name}
            draggable={false}
            className="max-h-[min(48vh,440px)] w-full object-contain"
          />
        ) : kind === "pdf" ? (
          <PdfEvidenceViewer
            key={current.evidence_id}
            fileUrl={current.file_url}
            fileName={name}
            zoom={0.7}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 p-6 text-center">
            <FileText className="size-8 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium">{t("noPreviewTitle")}</p>
            <p className="max-w-sm text-sm text-muted-foreground">{t("noPreviewDescription")}</p>
          </div>
        )}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {kind === "image" ? (
          <FileImage className="size-3.5" aria-hidden />
        ) : (
          <FileText className="size-3.5" aria-hidden />
        )}
        <span>{t(`kind.${kind}`)}</span>
        <span aria-hidden>·</span>
        <span>{t("viewOnly")}</span>
      </p>

      {total > 1 ? (
        <div role="group" aria-label={t("strip")} className="flex gap-2 overflow-x-auto p-0.5 pb-2">
          {evidences.map((evidence, position) => {
            const selected = position === safeIndex;
            const thumbKind = evidenceKind(evidence);
            const thumbName = evidence.file_name ?? t("noName");
            return (
              <button
                key={evidence.evidence_id}
                type="button"
                aria-label={thumbName}
                aria-pressed={selected}
                data-evidence-thumb={position}
                onClick={() => onIndexChange(position)}
                className={cn(
                  "flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:w-20",
                  selected ? "border-primary ring-2 ring-primary/30" : "hover:border-foreground/30",
                )}
              >
                {thumbKind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- presigned evidence thumbnail
                  <img src={evidence.file_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <FileText className="size-6 text-muted-foreground" aria-hidden />
                )}
              </button>
            );
          })}
        </div>
      ) : null}

      {children}
    </div>
  );
}
