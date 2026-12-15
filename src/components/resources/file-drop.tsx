"use client";

import { useId, useRef, useState } from "react";
import { AlertCircle, Upload, UploadCloud } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { ResourceType } from "@/lib/api/resources";
import { MAX_FILE_MB, checkFile, formatFileSize, type FileCheck } from "@/lib/resources/resource-display";
import { cn } from "@/lib/utils";
import { TypeIcon } from "./resource-bits";

/** The file a drop zone holds and whether it can be uploaded. */
export type PickedFile = { file: File; check: FileCheck };

/**
 * Drop zone + «Elegir archivo» for one file. Validates the extension, the
 * size and, when replacing, that the type stays the same.
 */
export function FileDrop({
  value,
  onChange,
  accept,
  title,
  hint,
  sameTypeAs,
  invalid = false,
  errorId,
}: {
  value: PickedFile | null;
  onChange: (value: PickedFile | null) => void;
  accept: string;
  title: string;
  hint: string;
  sameTypeAs?: ResourceType;
  invalid?: boolean;
  errorId?: string;
}) {
  const t = useTranslations("ops.resources.file");
  const locale = useLocale();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function take(file: File | undefined) {
    if (!file) return;
    onChange({ file, check: checkFile(file, sameTypeAs) });
  }

  if (value) {
    const { file, check } = value;
    const size = formatFileSize(file.size, locale) ?? "";
    let why: string | null = null;
    if (!check.ok) {
      if (check.reason === "extension") why = check.ext ? t("errors.extension", { ext: check.ext }) : t("errors.extensionNone");
      else if (check.reason === "size") why = t("errors.size", { size, max: MAX_FILE_MB });
      else if (sameTypeAs && (sameTypeAs === "document" || sameTypeAs === "audio" || sameTypeAs === "image"))
        why = t("errors.type", { type: t(`typeWord.${sameTypeAs}`), exts: t(`exts.${sameTypeAs}`) });
    }
    return (
      <div className="space-y-1.5">
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl bg-card px-4 py-3 shadow-card",
            why && "ring-1 ring-destructive/60",
          )}
        >
          {check.ok ? (
            <TypeIcon type={check.type} className={cn("size-5 shrink-0", why ? "text-destructive" : "text-muted-foreground")} />
          ) : (
            <AlertCircle aria-hidden className="size-5 shrink-0 text-destructive" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">{file.name}</span>
            <span className="block text-xs text-muted-foreground tabular-nums">
              {[check.ext?.toUpperCase(), size].filter(Boolean).join(" · ")}
            </span>
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            {t("remove")}
          </Button>
        </div>
        {why ? (
          <p role="alert" id={errorId} className="flex items-start gap-1.5 text-sm text-destructive">
            <AlertCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            {why}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      onDragEnter={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files[0]);
      }}
      className={cn(
        "flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
        over ? "border-primary bg-primary/5" : "border-border",
        invalid && "border-destructive",
      )}
    >
      <UploadCloud aria-hidden className="size-6 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
        <Upload aria-hidden />
        {t("choose")}
      </Button>
      <input
        ref={input}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-invalid={invalid || undefined}
        aria-describedby={errorId}
        onChange={(event) => {
          take(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </div>
  );
}
