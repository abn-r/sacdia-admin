"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, Download, ExternalLink, Lock, Pencil, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { InlineNotice } from "@/components/shared/inline-notice";
import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { ApiError } from "@/lib/api/client";
import {
  deleteResource,
  getResourceOverview,
  getResourceSignedUrl,
  restoreResource,
  updateResource,
  type ClubTypeRef,
  type ResourceCategory,
  type ResourceOverview,
  type ResourceUpdate,
} from "@/lib/api/resources";
import {
  FILE_ACCEPT,
  MAX_FILE_MB,
  categoryNameOf,
  clubTypeOf,
  isFileType,
  readOnlyReason,
  type ResourceAccess,
} from "@/lib/resources/resource-display";
import { FileDrop, type PickedFile } from "./file-drop";
import { EDIT_FORM_ID, ResourceEditForm } from "./resource-edit-form";
import { MemberView, ResourcePreview } from "./resource-preview";
import { KeyRows, ReadOnlyLine, SheetSection, TypeTile, useResourceWords } from "./resource-bits";

export const SHEET_CLASS =
  "flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[520px]";

type Load =
  | { state: "loading" }
  | { state: "ready"; resource: ResourceOverview }
  | { state: "missing" }
  | { state: "error" };

type Mode = "view" | "edit" | "replace";

/**
 * Sheet of one resource (contract §5.3, mockup `v3.js:878-923`): preview and
 * file actions, «Datos» editable in place, «Alcance», «Cómo lo ve un
 * miembro», «Registro», and Restaurar / Eliminar… at the viewer's anchor.
 */
export function ResourceSheet({
  resourceId,
  canRestoreHint,
  onClose,
  navigation,
  access,
  categories,
  clubTypes,
  onChanged,
}: {
  resourceId: string | null;
  /** `can_restore` of the trash row, when the sheet opened from Eliminados. */
  canRestoreHint?: boolean;
  onClose: () => void;
  navigation: QueueNavigation;
  access: ResourceAccess;
  categories: ResourceCategory[];
  clubTypes: ClubTypeRef[];
  /** The resource changed (saved, replaced, deleted, restored): refresh the list. */
  onChanged: () => void;
}) {
  const t = useTranslations("ops.resources.sheet");
  const tr = useTranslations("ops.resources");
  const words = useResourceWords();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [mode, setMode] = useState<Mode>("view");
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    if (resourceId === null) return;
    const id = ++request.current;
    // Data fetching: state is set after the request settles.
    setLoad((current) => (current.state === "ready" && current.resource.resource_id === resourceId ? current : { state: "loading" }));
    getResourceOverview(resourceId)
      .then((resource) => {
        if (id === request.current) setLoad({ state: "ready", resource });
      })
      .catch((error: unknown) => {
        if (id !== request.current) return;
        setLoad(
          error instanceof ApiError && (error.status === 404 || error.status === 403) ? { state: "missing" } : { state: "error" },
        );
      });
  }, [resourceId, reloadKey]);

  // Moving to another resource leaves edit or replace.
  const [seenId, setSeenId] = useState(resourceId);
  if (seenId !== resourceId) {
    setSeenId(resourceId);
    setMode("view");
    setPicked(null);
  }

  const resource = load.state === "ready" && load.resource.resource_id === resourceId ? load.resource : null;
  const canRestore = resource ? (resource.can_restore ?? canRestoreHint ?? false) : false;
  const editable = Boolean(resource?.active && resource.can_edit);

  async function openFile() {
    if (!resource) return;
    if (resource.resource_type === "video_link") {
      if (resource.external_url) window.open(resource.external_url, "_blank", "noopener,noreferrer");
      return;
    }
    if (resource.resource_type === "text") {
      try {
        await navigator.clipboard.writeText(resource.content ?? "");
        toast.success(t("copied"));
      } catch {
        toast.error(t("copyFailed"));
      }
      return;
    }
    try {
      const url = (await getResourceSignedUrl(resource.resource_id)) ?? resource.signed_url;
      if (!url) throw new Error("missing url");
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error(t("downloadFailed"));
    }
  }

  async function run(action: () => Promise<void>, failed: string) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : failed);
    } finally {
      setBusy(false);
    }
  }

  function save(update: ResourceUpdate) {
    if (!resource) return;
    void run(async () => {
      await updateResource(resource.resource_id, update);
      toast.success(t("saved"));
      setMode("view");
      setReloadKey((key) => key + 1);
      onChanged();
    }, t("saveFailed"));
  }

  function replace() {
    if (!resource || !picked?.check.ok) return;
    const body = new FormData();
    body.set("file", picked.file);
    void run(async () => {
      await updateResource(resource.resource_id, body);
      toast.success(t("replaced"));
      setMode("view");
      setPicked(null);
      setReloadKey((key) => key + 1);
      onChanged();
    }, t("replaceFailed"));
  }

  function restore() {
    if (!resource) return;
    void run(async () => {
      await restoreResource(resource.resource_id);
      toast.success(tr("list.restored", { title: resource.title }));
      setReloadKey((key) => key + 1);
      onChanged();
    }, tr("list.restoreFailed"));
  }

  async function remove() {
    if (!resource) return;
    await deleteResource(resource.resource_id);
    toast.success(tr("delete.done", { title: resource.title }));
    navigation.advance();
    onChanged();
  }

  let body: ReactNode;
  if (load.state === "loading" || (load.state === "ready" && !resource)) body = <SheetSkeleton />;
  else if (load.state === "missing") body = <Gone />;
  else if (load.state === "error" || !resource)
    body = (
      <div className="px-6 py-5">
        <InlineNotice
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => setReloadKey((key) => key + 1)}>
              {t("retry")}
            </Button>
          }
        >
          {t("error")}
        </InlineNotice>
      </div>
    );
  else {
    const reason = words.readOnly(readOnlyReason({ ...resource, can_restore: canRestore }, access));
    const category = categoryNameOf(resource, categories);
    const clubType = clubTypeOf(resource, clubTypes);
    const fileType = isFileType(resource.resource_type) ? resource.resource_type : null;
    const sectionTitle =
      resource.resource_type === "video_link" ? t("link") : resource.resource_type === "text" ? t("content") : t("file");
    const openLabel =
      resource.resource_type === "video_link" ? t("openLink") : resource.resource_type === "text" ? t("copyText") : t("download");
    const OpenIcon = resource.resource_type === "video_link" ? ExternalLink : resource.resource_type === "text" ? Copy : Download;

    body = (
      <div className="space-y-6 px-6 py-5">
        {!resource.active ? (
          <InlineNotice>
            <span className="block font-medium">{t("deletedTitle")}</span>
            <span className="block text-muted-foreground">
              {resource.deleted_by_user
                ? t("deletedText", { name: resource.deleted_by_user.name, date: words.longDate(resource.deleted_at) })
                : t("deletedTextUnknown", { date: words.longDate(resource.deleted_at) })}
            </span>
          </InlineNotice>
        ) : null}
        {reason ? <ReadOnlyLine>{reason}</ReadOnlyLine> : null}

        <SheetSection title={sectionTitle}>
          {mode === "replace" && fileType ? (
            <div className="space-y-3">
              <FileDrop
                value={picked}
                onChange={setPicked}
                accept={FILE_ACCEPT[fileType]}
                title={t("replaceDrop")}
                hint={t("replaceHint", { exts: tr(`file.exts.${fileType}`), max: MAX_FILE_MB })}
                sameTypeAs={fileType}
                errorId="replace-file-error"
              />
              <p className="text-xs text-muted-foreground">
                {resource.file_name ? t("replaceNote", { file: resource.file_name }) : t("replaceNoteNoFile")}
              </p>
            </div>
          ) : (
            <>
              <ResourcePreview resource={resource} />
              {resource.active ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => void openFile()}>
                    <OpenIcon aria-hidden />
                    {openLabel}
                  </Button>
                  {editable && fileType ? (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setMode("replace")}>
                      <RefreshCw aria-hidden />
                      {t("replace")}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </SheetSection>

        {mode === "edit" ? (
          <SheetSection title={t("data")} meta={t("editing")}>
            <ResourceEditForm
              resource={resource}
              categories={categories}
              clubTypes={clubTypes}
              disabled={busy}
              onSubmit={save}
            />
          </SheetSection>
        ) : (
          <SheetSection
            title={t("data")}
            meta={
              editable && mode === "view" ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => setMode("edit")}>
                  <Pencil aria-hidden />
                  {t("editData")}
                </Button>
              ) : undefined
            }
          >
            <KeyRows
              rows={[
                {
                  key: "description",
                  label: t("description"),
                  block: true,
                  value: resource.description || <span className="text-muted-foreground">{t("noDescription")}</span>,
                },
                { key: "category", label: t("category"), value: category ?? tr("list.noCategory") },
                { key: "clubType", label: t("clubType"), value: clubType?.name || tr("list.allClubs") },
                { key: "type", label: t("type"), value: tr(`types.${resource.resource_type}`) },
              ]}
            />
          </SheetSection>
        )}

        <SheetSection title={t("scope")}>
          <KeyRows
            rows={[
              { key: "level", label: t("level"), value: tr(`levels.${resource.scope_level}`) },
              { key: "territory", label: t("territory"), value: words.scopeName(resource) },
              ...(resource.reach
                ? [
                    {
                      key: "reach",
                      label: resource.active ? t("seenBy") : t("seenByBefore"),
                      value: (
                        <span className="flex flex-col items-end">
                          <span>{t("clubs", { count: resource.reach.clubs })}</span>
                          <span className="text-xs font-normal text-muted-foreground">
                            {t("peopleInApp", { count: resource.reach.people })}
                          </span>
                        </span>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </SheetSection>

        {resource.member_view ? (
          <SheetSection title={t("member")} meta={t("memberMeta")}>
            <MemberView resource={resource} />
          </SheetSection>
        ) : null}

        <SheetSection title={t("record")}>
          <KeyRows
            rows={[
              { key: "by", label: t("uploadedBy"), value: resource.uploaded_by_user?.name ?? t("unknownPerson") },
              { key: "date", label: t("date"), value: words.longDate(resource.created_at) },
              {
                key: "modified",
                label: t("modified"),
                value: resource.modified_at ? (
                  words.longDate(resource.modified_at)
                ) : (
                  <span className="font-normal text-muted-foreground">{t("noChanges")}</span>
                ),
              },
            ]}
          />
        </SheetSection>
      </div>
    );
  }

  let footer: ReactNode = null;
  if (resource && mode === "edit") {
    footer = (
      <>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setMode("view")}>
          {t("cancel")}
        </Button>
        <Button type="submit" form={EDIT_FORM_ID} loading={busy}>
          {t("save")}
        </Button>
      </>
    );
  } else if (resource && mode === "replace") {
    footer = (
      <>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setMode("view");
            setPicked(null);
          }}
        >
          {t("cancel")}
        </Button>
        <Button type="button" loading={busy} disabled={!picked?.check.ok} onClick={replace}>
          <RefreshCw aria-hidden />
          {t("replace")}
        </Button>
      </>
    );
  } else if (resource && !resource.active && canRestore) {
    footer = (
      <Button type="button" loading={busy} onClick={restore}>
        <RotateCcw aria-hidden />
        {t("restore")}
      </Button>
    );
  } else if (resource && resource.active && resource.can_delete) {
    footer = (
      <Button
        type="button"
        variant="ghost"
        className="text-destructive hover:text-destructive"
        onClick={() => setConfirmDelete(true)}
      >
        <Trash2 aria-hidden />
        {t("delete")}
      </Button>
    );
  }

  return (
    <Sheet open={resourceId !== null} onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <SheetContent className={SHEET_CLASS}>
        {mode === "view" ? <QueueSheetNav navigation={navigation} disabled={busy} /> : null}
        <SheetHeader className="flex-row items-start gap-3 border-b px-6 py-5 pr-40">
          {resource ? <TypeTile type={resource.resource_type} size="lg" /> : null}
          <div className="min-w-0 space-y-1">
            <SheetTitle className="text-lg font-semibold tracking-tight">{resource?.title ?? t("loadingTitle")}</SheetTitle>
            <SheetDescription>
              {resource ? `${tr(`types.${resource.resource_type}`)} · ${words.meta(resource)}` : t("loadingTitle")}
            </SheetDescription>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
        {footer ? <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">{footer}</SheetFooter> : null}
      </SheetContent>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        tone="destructive"
        title={tr("delete.title", { title: resource?.title ?? "" })}
        description={tr("delete.description")}
        confirmLabel={tr("delete.action")}
        onConfirm={remove}
      />
    </Sheet>
  );
}

function Gone() {
  const t = useTranslations("ops.resources.sheet");
  return (
    <div className="space-y-1 px-6 py-8 text-center">
      <Lock aria-hidden className="mx-auto mb-2 size-6 text-muted-foreground" />
      <p className="font-semibold text-foreground">{t("goneTitle")}</p>
      <p className="text-sm text-muted-foreground">{t("goneText")}</p>
    </div>
  );
}

function SheetSkeleton() {
  return (
    <div aria-busy className="space-y-5 px-6 py-5">
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2">
          <div className="h-3 w-28 animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        </div>
      ))}
    </div>
  );
}
