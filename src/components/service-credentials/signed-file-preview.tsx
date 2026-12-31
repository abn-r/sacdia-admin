"use client";

import { useState } from "react";
import { Download, FileText, Image as ImageIcon, Loader2, ZoomIn } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PdfInlineViewer } from "@/components/shared/pdf-inline-viewer";

type Props = {
  url: string;
  mimeType: string | null;
  fileName: string | null;
  personName: string;
  /** Tells the sheet a bigger view sits on top, so j/k do not walk the list. */
  onEnlargedChange?: (open: boolean) => void;
};

type Kind = "image" | "pdf" | "other";

function detectKind(mimeType: string | null, fileName: string | null): Kind {
  const mime = (mimeType ?? "").toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  const name = (fileName ?? "").toLowerCase();
  if (/\.(png|jpe?g|webp|gif|heic)$/.test(name)) return "image";
  if (name.endsWith(".pdf")) return "pdf";
  return "other";
}

/**
 * The signed file: image inline or PDF in the shared inline viewer (blob
 * iframe, allowed by the CSP), with its name, «Ver en grande» (the same file
 * in a bigger window) and «Descargar». The signed URL lives 15 minutes: the
 * parent refetches the detail on open.
 */
export function SignedFilePreview({ url, mimeType, fileName, personName, onEnlargedChange }: Props) {
  const t = useTranslations("service_credentials.detail.preview");
  const kind = detectKind(mimeType, fileName);
  // Keyed by URL: a new signed URL starts loading again without an effect.
  const [loaded, setLoaded] = useState<{ url: string; state: "ready" | "failed" } | null>(null);
  const imageState = loaded?.url === url ? loaded.state : "loading";
  const [enlarged, setEnlarged] = useState(false);

  function setBig(next: boolean) {
    setEnlarged(next);
    onEnlargedChange?.(next);
  }

  const stage = (big: boolean) =>
    kind === "image" ? (
      <div className={big ? "flex max-h-[78vh] items-center justify-center" : "relative flex max-h-[60vh] min-h-40 items-center justify-center"}>
        {!big && imageState === "loading" ? (
          <div className="absolute inset-0 flex items-center justify-center" role="status" aria-label={t("loading")}>
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : null}
        {imageState === "failed" ? (
          <p className="p-6 text-center text-sm text-muted-foreground">{t("failed")}</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL
          <img
            src={url}
            alt={t("imageAlt", { name: personName })}
            className={big ? "max-h-[78vh] w-auto max-w-full object-contain" : "max-h-[60vh] w-auto max-w-full object-contain"}
            onLoad={() => setLoaded({ url, state: "ready" })}
            onError={() => setLoaded({ url, state: "failed" })}
          />
        )}
      </div>
    ) : kind === "pdf" ? (
      <PdfInlineViewer src={url} title={t("pdfTitle", { name: personName })} errorLabel={t("failed")} className={big ? "h-[78vh] w-full" : "h-[60vh] w-full"} />
    ) : (
      <p className="p-6 text-center text-sm text-muted-foreground">{t("failed")}</p>
    );

  const FileIcon = kind === "pdf" ? FileText : ImageIcon;

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-lg border bg-muted/30">{stage(false)}</div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <FileIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-xs text-foreground" title={fileName ?? undefined}>
          {fileName ?? "—"}
        </span>
        <Button type="button" variant="ghost" size="xs" onClick={() => setBig(true)}>
          <ZoomIn aria-hidden="true" />
          {t("enlarge")}
        </Button>
        <Button asChild variant="ghost" size="xs">
          <a href={url} target="_blank" rel="noopener noreferrer" download={fileName ?? undefined}>
            <Download aria-hidden="true" />
            {t("download")}
          </a>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t("linkExpires")}</p>

      <Dialog open={enlarged} onOpenChange={setBig}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t("enlargedTitle", { name: personName })}</DialogTitle>
            <DialogDescription className="truncate">{fileName ?? ""}</DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden rounded-lg border bg-muted/30">{stage(true)}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
