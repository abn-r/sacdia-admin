"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FileText, Image as ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { PdfInlineViewer } from "@/components/shared/pdf-inline-viewer";
import { Button } from "@/components/ui/button";
import { isImageFile, isPdfFile, type ReviewFile } from "@/lib/evidence-review/files";
import { cn } from "@/lib/utils";

/** True once the signed URL failed to load, so the file falls back to the generic tile. */
function useImageFailed(url: string): [boolean, () => void] {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return [failedUrl === url, () => setFailedUrl(url)];
}

function typingIn(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

/** Thumbnail of one file: the image itself, or a tile with the file's name and kind. */
export function FileThumb({
  file,
  active = false,
  showName = true,
  onOpen,
}: {
  file: ReviewFile["file"];
  active?: boolean;
  showName?: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("queues.classes.files");
  const [failed, markFailed] = useImageFailed(file.file_url);
  const image = isImageFile(file) && !failed;
  const pdf = isPdfFile(file);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-pressed={active}
      aria-label={t("open", { name: file.file_name, kind: image ? t("image") : pdf ? t("pdf") : t("file") })}
      className={cn(
        "group flex w-28 flex-col gap-1 rounded-lg text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        active && "ring-2 ring-primary",
      )}
    >
      <span className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- presigned URL from the backend
          <img src={file.file_url} alt="" loading="lazy" onError={markFailed} className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 px-2 text-center text-muted-foreground">
            <FileText className="size-6" aria-hidden="true" />
            <span className="line-clamp-2 break-all text-2xs">{file.file_name}</span>
          </span>
        )}
      </span>
      {showName ? (
        <span className="flex items-center gap-1 text-2xs text-muted-foreground">
          {image ? <ImageIcon className="size-3 shrink-0" aria-hidden="true" /> : <FileText className="size-3 shrink-0" aria-hidden="true" />}
          <span className="truncate">{file.file_name}</span>
        </span>
      ) : null}
    </button>
  );
}

/** Gallery of the files of one requirement (or of the whole class requirement). */
export function FileGallery({
  files,
  label,
  onOpen,
}: {
  files: { index: number; file: ReviewFile["file"] }[];
  label: string;
  onOpen: (index: number) => void;
}) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {files.map(({ index, file }) => (
        <li key={`${index}-${file.evidence_file_id}`}>
          <FileThumb file={file} onOpen={() => onOpen(index)} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Large view of one file with its caption, the position in the list and the
 * strip of the others. Left and right arrows move between files.
 */
export function FileViewer({
  files,
  index,
  backLabel,
  onIndexChange,
  onClose,
}: {
  files: ReviewFile[];
  index: number;
  /** Where «back» goes: «Requisitos» or «Archivos». */
  backLabel: string;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations("queues.classes.files");
  const current = files[index];
  const total = files.length;
  const [failed, markFailed] = useImageFailed(current?.file.file_url ?? "");

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || typingIn(event.target) || total < 2) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onIndexChange((index - 1 + total) % total);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onIndexChange((index + 1) % total);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [index, onIndexChange, total]);

  if (!current) return null;
  const { file, caption } = current;

  return (
    <div className="flex flex-col gap-3" data-testid="file-viewer">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          <ChevronLeft aria-hidden="true" />
          {backLabel}
        </Button>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{file.file_name}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{t("position", { index: index + 1, total })}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("previous")}
          disabled={total < 2}
          onClick={() => onIndexChange((index - 1 + total) % total)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("next")}
          disabled={total < 2}
          onClick={() => onIndexChange((index + 1) % total)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{caption}</p>
      <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
        {isImageFile(file) && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element -- presigned URL from the backend
          <img src={file.file_url} alt={file.file_name} onError={markFailed} className="max-h-[60vh] w-full object-contain" />
        ) : isPdfFile(file) ? (
          <PdfInlineViewer title={file.file_name} src={file.file_url} className="h-[60vh] w-full" />
        ) : (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <FileText className="size-8 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">{t("unsupported")}</p>
            <Button asChild variant="outline" size="sm">
              <a href={file.file_url} download>
                <Download aria-hidden="true" />
                {t("download")}
              </a>
            </Button>
          </div>
        )}
      </div>
      {total > 1 ? (
        <ul aria-label={t("strip")} className="flex flex-wrap gap-2">
          {files.map((entry, position) => (
            <li key={`${position}-${entry.file.evidence_file_id}`}>
              <FileThumb file={entry.file} showName={false} active={position === index} onOpen={() => onIndexChange(position)} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
