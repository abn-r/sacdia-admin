"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, ExternalLink, FileText, ImageIcon, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PdfInlineViewer } from "@/components/shared/pdf-inline-viewer";
import {
  getCertificateBulkImportFileDownloadUrl,
  type CertificateBulkImportFile,
  type FileDownloadUrl,
} from "@/lib/api/certificate-bulk-imports";
import { cn } from "@/lib/utils";

/** Which file and page the viewer shows; `navigationKey` re-opens the same page after the reviewer scrolled away. */
export type ProofViewerTarget = { fileId: string; page: number; navigationKey: string };

export function isImageFile(file: CertificateBulkImportFile) {
  return file.file_type.toLowerCase().startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(file.file_name);
}

export function isPdfFile(file: CertificateBulkImportFile) {
  return file.file_type.toLowerCase().includes("pdf") || /\.pdf$/i.test(file.file_name);
}

type DownloadState = { phase: "loading" } | { phase: "error" } | { phase: "ready"; data: FileDownloadUrl };

/**
 * Signed URL of every file of the batch (evidence is private, no public
 * fallback). Each file is keyed by what it was fetched for, so anything else
 * reads as "loading".
 */
function useFileUrls(files: readonly CertificateBulkImportFile[]) {
  const [results, setResults] = useState<Record<string, { tick: number; state: Exclude<DownloadState, { phase: "loading" }> }>>({});
  const [ticks, setTicks] = useState<Record<string, number>>({});
  const signature = files.map((file) => `${file.batch_id}|${file.file_id}|${ticks[file.file_id] ?? 0}`).join(",");

  useEffect(() => {
    let cancelled = false;
    for (const file of files) {
      const tick = ticks[file.file_id] ?? 0;
      getCertificateBulkImportFileDownloadUrl(file.batch_id, file.file_id)
        .then((data) => {
          if (!cancelled) setResults((prev) => ({ ...prev, [file.file_id]: { tick, state: { phase: "ready", data } } }));
        })
        .catch(() => {
          if (!cancelled) setResults((prev) => ({ ...prev, [file.file_id]: { tick, state: { phase: "error" } } }));
        });
    }
    return () => {
      cancelled = true;
    };
    // `signature` stands for files + retry ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const stateOf = (fileId: string): DownloadState => {
    const found = results[fileId];
    return found && found.tick === (ticks[fileId] ?? 0) ? found.state : { phase: "loading" };
  };
  const retry = useCallback((fileId: string) => setTicks((prev) => ({ ...prev, [fileId]: (prev[fileId] ?? 0) + 1 })), []);
  return { stateOf, retry };
}

function FileBody({
  file,
  state,
  page,
  navigationKey,
  heightClass,
  onRetry,
}: {
  file: CertificateBulkImportFile;
  state: DownloadState;
  page: number;
  navigationKey: string;
  heightClass: string;
  onRetry: () => void;
}) {
  const t = useTranslations("certificate_bulk_imports.proof");
  if (state.phase === "loading") {
    return <Skeleton className={cn("w-full rounded-lg", heightClass)} aria-label={t("loading")} />;
  }
  if (state.phase === "error") {
    return (
      <ErrorState
        variant="inline"
        icon={FileText}
        title={t("unavailable")}
        description={t("unavailableHint")}
        onRetry={onRetry}
      />
    );
  }
  if (isImageFile(file)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- presigned download_url (expiring signature would defeat the optimizer cache)
      <img
        src={state.data.download_url}
        alt={file.file_name}
        className={cn("w-full rounded-lg border bg-background object-contain", heightClass)}
      />
    );
  }
  if (isPdfFile(file)) {
    return (
      <PdfInlineViewer
        title={file.file_name}
        src={state.data.download_url}
        initialPage={page}
        navigationKey={navigationKey}
        className={cn("w-full rounded-lg border bg-background", heightClass)}
      />
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg bg-muted/40 p-8 text-center text-muted-foreground">
      <ImageIcon aria-hidden="true" />
      <p className="text-sm">{t("noPreview")}</p>
    </div>
  );
}

/**
 * Voucher of the batch: the file in view with its pager (PDF pages), a zoom
 * dialog and a strip with one thumbnail per file. The page follows the
 * certificate the reviewer is on.
 */
export function CertificateBatchProof({
  files,
  target,
  readingFailed = false,
  title,
  onChange,
}: {
  files: CertificateBulkImportFile[];
  target: ProofViewerTarget | null;
  /** The reading of the batch failed: tell the reviewer to compare with the image. */
  readingFailed?: boolean;
  /** Accessible name of the zoom dialog (member name). */
  title: string;
  onChange: (fileId: string, page: number) => void;
}) {
  const t = useTranslations("certificate_bulk_imports.proof");
  const { stateOf, retry } = useFileUrls(files);
  const [zoom, setZoom] = useState(false);
  const fileIndex = Math.max(
    0,
    files.findIndex((f) => f.file_id === target?.fileId),
  );
  const file = files[fileIndex];

  if (!file) {
    return <EmptyState icon={FileText} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  const state = stateOf(file.file_id);
  const total = typeof file.page_count === "number" && file.page_count >= 1 ? file.page_count : 1;
  const page = Math.min(Math.max(1, target && target.fileId === file.file_id ? target.page : 1), total);
  const navigationKey = target?.navigationKey ?? "";
  const pager = isPdfFile(file) && total > 1;

  return (
    <section aria-label={t("region")} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="flex min-w-0 flex-1 items-center gap-1.5 font-medium text-sm">
          <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{file.file_name}</span>
        </p>
        {files.length > 1 && (
          <span className="text-muted-foreground text-xs tabular-nums">
            {t("fileOf", { n: fileIndex + 1, total: files.length })}
          </span>
        )}
        {pager && (
          <span className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="max-md:size-11"
              aria-label={t("previousPage")}
              disabled={page <= 1}
              onClick={() => onChange(file.file_id, page - 1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="text-xs tabular-nums">{t("pageOf", { page, total })}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="max-md:size-11"
              aria-label={t("nextPage")}
              disabled={page >= total}
              onClick={() => onChange(file.file_id, page + 1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </span>
        )}
        {state.phase === "ready" && (
          <Button variant="ghost" size="icon-sm" className="max-md:size-11" asChild>
            <a href={state.data.download_url} target="_blank" rel="noreferrer" aria-label={t("open")}>
              <ExternalLink aria-hidden="true" />
            </a>
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="max-md:size-11"
          aria-label={t("zoom")}
          disabled={state.phase !== "ready"}
          onClick={() => setZoom(true)}
        >
          <ZoomIn aria-hidden="true" />
        </Button>
      </div>

      <FileBody
        file={file}
        state={state}
        page={page}
        navigationKey={navigationKey}
        heightClass="h-[360px] min-[1100px]:h-[520px]"
        onRetry={() => retry(file.file_id)}
      />

      {readingFailed && (
        <p role="note" className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-muted-foreground text-xs">
          <ImageIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{t("readingFailed")}</span>
        </p>
      )}

      {files.length > 1 && (
        <ul aria-label={t("filesLabel")} className="flex gap-2 overflow-x-auto pt-1">
          {files.map((f, index) => {
            const thumb = stateOf(f.file_id);
            const current = f.file_id === file.file_id;
            return (
              <li key={f.file_id} className="shrink-0">
                <button
                  type="button"
                  aria-current={current ? "true" : undefined}
                  aria-label={
                    f.page_count && f.page_count > 1
                      ? t("fileWithPages", { name: f.file_name, count: f.page_count })
                      : f.file_name
                  }
                  onClick={() => onChange(f.file_id, 1)}
                  className={cn(
                    "flex w-24 flex-col items-stretch gap-1 rounded-lg border p-1.5 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 max-md:min-h-11",
                    current ? "border-primary bg-primary-soft" : "border-border hover:bg-muted",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-14 items-center justify-center overflow-hidden rounded-md bg-muted"
                  >
                    {isImageFile(f) && thumb.phase === "ready" ? (
                      // eslint-disable-next-line @next/next/no-img-element -- presigned download_url
                      <img src={thumb.data.download_url} alt="" className="size-full object-contain" />
                    ) : (
                      <FileText className="size-5 text-muted-foreground" />
                    )}
                  </span>
                  <span className="truncate text-[11px] leading-4" title={f.file_name}>
                    {index + 1}. {f.file_name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-h-[92vh] gap-4 overflow-hidden sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle className="font-semibold tracking-tight">
              {total > 1 ? t("zoomTitlePage", { name: file.file_name, page, total }) : file.file_name}
            </DialogTitle>
            <DialogDescription>{title}</DialogDescription>
          </DialogHeader>
          <FileBody
            file={file}
            state={state}
            page={page}
            navigationKey={`${navigationKey}:zoom`}
            heightClass="h-[72vh]"
            onRetry={() => retry(file.file_id)}
          />
        </DialogContent>
      </Dialog>
    </section>
  );
}
