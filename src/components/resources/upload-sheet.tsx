"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Play, ScrollText, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { InlineNotice } from "@/components/shared/inline-notice";
import { Segmented } from "@/components/shared/segmented";
import {
  createResource,
  type ClubTypeRef,
  type PublishTarget,
  type ResourceCategory,
  type ScopeLevel,
} from "@/lib/api/resources";
import { ACCEPT_ANY_FILE, MAX_FILE_MB, TITLE_MAX, isHttpsUrl, titleFromFileName } from "@/lib/resources/resource-display";
import { FileDrop, type PickedFile } from "./file-drop";

const EXIT_MS = 200;
const LIST_HREF = "/dashboard/resources";
const NONE = "none";

type Kind = "file" | "link" | "text";

type Errors = Partial<Record<"file" | "url" | "text" | "title" | "target", true>>;

function targetKey(level: string, id: number | null) {
  return `${level}:${id ?? ""}`;
}

/**
 * «Subir recurso» (contract §5.3, mockup `v3.js:925-1069`): ONE side sheet,
 * no steps. Level and territory come from `/resources/publish-targets`; the
 * file goes to the backend as multipart (it uploads to R2).
 */
export function UploadSheet({
  targets,
  categories,
  categoriesFailed,
  clubTypes,
  actorName,
  dismissHref,
}: {
  /** Where the viewer may publish; null when the request failed. */
  targets: PublishTarget[] | null;
  categories: ResourceCategory[];
  categoriesFailed: boolean;
  clubTypes: ClubTypeRef[];
  actorName: string;
  /** Direct load: replace the URL with the list instead of popping. */
  dismissHref?: string;
}) {
  const t = useTranslations("ops.resources.upload");
  const tr = useTranslations("ops.resources");
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [kind, setKind] = useState<Kind>("file");
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [url, setUrl] = useState("");
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(NONE);
  const [clubTypeId, setClubTypeId] = useState(NONE);
  const usable = useMemo(() => (targets ?? []).filter((target) => target.nodes.length > 0), [targets]);
  const [level, setLevel] = useState<ScopeLevel | null>(usable[0]?.level ?? null);
  const [node, setNode] = useState(() => (usable[0]?.nodes[0] ? targetKey(usable[0].level, usable[0].nodes[0].id) : ""));
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const titleTouched = useRef(false);

  const target = usable.find((entry) => entry.level === level) ?? usable[0] ?? null;
  const chosenNode = target?.nodes.find((entry) => targetKey(target.level, entry.id) === node) ?? target?.nodes[0] ?? null;

  const errors: Errors = useMemo(() => {
    if (!showErrors) return {};
    const next: Errors = {};
    if (kind === "file" && !picked) next.file = true;
    if (kind === "link" && !isHttpsUrl(url)) next.url = true;
    if (kind === "text" && !content.trim()) next.text = true;
    if (!title.trim()) next.title = true;
    if (!target || !chosenNode) next.target = true;
    return next;
  }, [showErrors, kind, picked, url, content, title, target, chosenNode]);

  const close = useCallback(
    (to?: string) => {
      setOpen(false);
      window.setTimeout(() => {
        if (to) {
          router.replace(to);
          router.refresh();
        } else if (dismissHref) router.replace(dismissHref);
        else router.back();
      }, EXIT_MS);
    },
    [router, dismissHref],
  );

  function pickFile(value: PickedFile | null) {
    setPicked(value);
    if (value?.check.ok && (!titleTouched.current || !title.trim())) {
      setTitle(titleFromFileName(value.file.name).slice(0, TITLE_MAX));
    }
  }

  async function submit() {
    setShowErrors(true);
    const invalidFile = kind === "file" && picked !== null && !picked.check.ok;
    const missing =
      (kind === "file" && !picked) ||
      (kind === "link" && !isHttpsUrl(url)) ||
      (kind === "text" && !content.trim()) ||
      !title.trim() ||
      !target ||
      !chosenNode;
    if (missing || invalidFile || !target || !chosenNode) {
      window.setTimeout(() => document.querySelector<HTMLElement>("[data-upload] [aria-invalid='true']")?.focus(), 0);
      return;
    }
    const body = new FormData();
    body.set("title", title.trim());
    body.set(
      "resource_type",
      kind === "link" ? "video_link" : kind === "text" ? "text" : picked!.check.ok ? picked!.check.type : "document",
    );
    body.set("scope_level", target.level);
    if (target.level !== "system" && chosenNode.id !== null) body.set("scope_id", String(chosenNode.id));
    if (description.trim()) body.set("description", description.trim());
    if (categoryId !== NONE) body.set("resource_category_id", categoryId);
    if (clubTypeId !== NONE) body.set("club_type_id", clubTypeId);
    if (kind === "file" && picked) body.set("file", picked.file);
    if (kind === "link") body.set("external_url", url.trim());
    if (kind === "text") body.set("content", content.trim());

    setSubmitting(true);
    try {
      const created = await createResource(body);
      toast.success(t("done", { title: title.trim() }));
      close(created?.resource_id ? `${LIST_HREF}?resource=${encodeURIComponent(created.resource_id)}` : LIST_HREF);
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : t("failed"));
      setSubmitting(false);
    }
  }

  const canPublish = usable.length > 0;

  return (
    <Sheet open={open} onOpenChange={(next) => (next || submitting ? undefined : close())}>
      <SheetContent
        data-upload
        className="flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[600px]"
      >
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg font-semibold tracking-tight">{t("title")}</SheetTitle>
          <SheetDescription>{t("description", { name: actorName })}</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <form
            id="upload-form"
            noValidate
            aria-busy={submitting}
            className="space-y-6 px-6 py-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!submitting) void submit();
            }}
          >
            {targets === null ? <InlineNotice>{t("targetsError")}</InlineNotice> : null}
            {targets !== null && !canPublish ? <InlineNotice>{t("noTargets")}</InlineNotice> : null}

            <fieldset className="space-y-3" disabled={submitting}>
              <legend id="upload-kind" className="mb-2 text-sm font-medium">
                {t("what")}
              </legend>
              <Segmented<Kind>
                labelledBy="upload-kind"
                value={kind}
                onChange={setKind}
                disabled={submitting}
                options={[
                  { value: "file", label: t("kindFile"), icon: <FileText aria-hidden className="size-4" /> },
                  { value: "link", label: t("kindLink"), icon: <Play aria-hidden className="size-4" /> },
                  { value: "text", label: t("kindText"), icon: <ScrollText aria-hidden className="size-4" /> },
                ]}
              />
              {kind === "file" ? (
                <div className="space-y-1.5">
                  <FileDrop
                    value={picked}
                    onChange={pickFile}
                    accept={ACCEPT_ANY_FILE}
                    title={t("drop")}
                    hint={t("acceptHint", { max: MAX_FILE_MB })}
                    invalid={Boolean(errors.file)}
                    errorId="upload-file-error"
                  />
                  {errors.file ? (
                    <p id="upload-file-error" className="text-sm text-destructive">
                      {t("fileRequired")}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {kind === "link" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="upload-url">{t("url")}</Label>
                  <Input
                    id="upload-url"
                    type="url"
                    inputMode="url"
                    value={url}
                    placeholder={t("urlPlaceholder")}
                    aria-invalid={errors.url || undefined}
                    aria-describedby={errors.url ? "upload-url-error" : "upload-url-hint"}
                    onChange={(event) => setUrl(event.target.value)}
                  />
                  {errors.url ? (
                    <p id="upload-url-error" className="text-sm text-destructive">
                      {tr("edit.urlInvalid")}
                    </p>
                  ) : (
                    <p id="upload-url-hint" className="text-xs text-muted-foreground">
                      {t("urlHint")}
                    </p>
                  )}
                </div>
              ) : null}
              {kind === "text" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="upload-text">{tr("edit.text")}</Label>
                  <Textarea
                    id="upload-text"
                    rows={6}
                    value={content}
                    aria-invalid={errors.text || undefined}
                    aria-describedby={errors.text ? "upload-text-error" : undefined}
                    onChange={(event) => setContent(event.target.value)}
                  />
                  {errors.text ? (
                    <p id="upload-text-error" className="text-sm text-destructive">
                      {tr("edit.textRequired")}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </fieldset>

            <fieldset className="space-y-4" disabled={submitting}>
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="upload-title">{tr("edit.title")}</Label>
                  <span className="text-xs text-muted-foreground tabular-nums" aria-hidden>
                    {title.length} / {TITLE_MAX}
                  </span>
                </div>
                <Input
                  id="upload-title"
                  maxLength={TITLE_MAX}
                  autoComplete="off"
                  value={title}
                  aria-invalid={errors.title || undefined}
                  aria-describedby={errors.title ? "upload-title-error" : undefined}
                  onChange={(event) => {
                    titleTouched.current = true;
                    setTitle(event.target.value);
                  }}
                />
                {errors.title ? (
                  <p id="upload-title-error" className="text-sm text-destructive">
                    {tr("edit.titleRequired")}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="upload-description">
                  {tr("edit.description")} <span className="font-normal text-muted-foreground">{tr("edit.optional")}</span>
                </Label>
                <Textarea
                  id="upload-description"
                  rows={2}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="upload-category">{tr("edit.category")}</Label>
                  <Select value={categoryId} onValueChange={setCategoryId} disabled={submitting}>
                    <SelectTrigger id="upload-category" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{tr("edit.noCategory")}</SelectItem>
                      {categories
                        .filter((category) => category.active)
                        .map((category) => (
                          <SelectItem key={category.resource_category_id} value={String(category.resource_category_id)}>
                            {category.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  {categoriesFailed ? <p className="text-xs text-muted-foreground">{t("categoriesFailed")}</p> : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="upload-club-type">{tr("edit.clubType")}</Label>
                  <Select value={clubTypeId} onValueChange={setClubTypeId} disabled={submitting}>
                    <SelectTrigger id="upload-club-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{tr("edit.allClubs")}</SelectItem>
                      {clubTypes.map((clubType) => (
                        <SelectItem key={clubType.club_type_id} value={String(clubType.club_type_id)}>
                          {clubType.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </fieldset>

            {canPublish && target ? (
              <fieldset className="space-y-3" disabled={submitting}>
                <legend className="mb-2 text-sm font-medium">{t("scope")}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    {usable.length > 1 ? (
                      <>
                        <Label htmlFor="upload-level">{t("level")}</Label>
                        <Select
                          value={target.level}
                          onValueChange={(value) => {
                            const next = usable.find((entry) => entry.level === value);
                            setLevel(next?.level ?? null);
                            setNode(next?.nodes[0] ? targetKey(next.level, next.nodes[0].id) : "");
                          }}
                        >
                          <SelectTrigger id="upload-level" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {usable.map((entry) => (
                              <SelectItem key={entry.level} value={entry.level}>
                                {tr(`levels.${entry.level}`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-medium">{t("level")}</p>
                        <p className="text-sm text-foreground">{tr(`levels.${target.level}`)}</p>
                      </>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {target.nodes.length > 1 ? (
                      <>
                        <Label htmlFor="upload-territory">{t("territory")}</Label>
                        <Select value={chosenNode ? targetKey(target.level, chosenNode.id) : ""} onValueChange={setNode}>
                          <SelectTrigger
                            id="upload-territory"
                            className="w-full"
                            aria-invalid={errors.target || undefined}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {target.nodes.map((entry) => (
                              <SelectItem key={targetKey(target.level, entry.id)} value={targetKey(target.level, entry.id)}>
                                {entry.context ? `${entry.name} · ${entry.context}` : entry.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-medium">{t("territory")}</p>
                        <p className="text-sm text-foreground">
                          {target.level === "system" ? tr("list.wholeSystem") : (chosenNode?.name ?? "")}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </fieldset>
            ) : null}
          </form>
        </div>

        <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
          <Button type="button" variant="outline" disabled={submitting} onClick={() => close()}>
            {t("cancel")}
          </Button>
          <Button type="submit" form="upload-form" loading={submitting} disabled={!canPublish}>
            <Upload aria-hidden />
            {submitting ? t("submitting") : t("submit")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
