"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { InlineNotice } from "@/components/shared/inline-notice";
import {
  NOTIFICATION_AUDIENCES,
  getNotificationAudience,
  type NotificationAudience,
  type NotificationAudiencePreview,
  type NotificationDestinations,
  type NotificationPerson,
} from "@/lib/api/notifications";
import { sendNotificationAction, type SendNotificationInput } from "@/lib/notifications/actions";
import {
  BODY_MAX,
  BODY_PREVIEW_CLAMP,
  TITLE_MAX,
  emptyDraft,
  pickAudience,
  reachOf,
  territoryTarget,
  validateDraft,
  type ComposeDraft,
  type ComposeErrors,
  type ComposeKind,
  type ComposePrefill,
  type TerritoryStep,
} from "@/lib/notifications/compose";
import { cn } from "@/lib/utils";
import { AppPreview } from "./app-preview";
import { ComposePerson } from "./compose-person";
import { ComposeTerritory } from "./compose-territory";
import { useNumber } from "./notification-bits";

const EXIT_MS = 200;
const TOAST_CODES = new Set(["NOTIF_BROADCAST_QUEUE_UNAVAILABLE", "NOTIF_SEND_FORBIDDEN"]);
const LIST_HREF = "/dashboard/notifications";

function newRequestId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "";
}

/**
 * «Nueva notificación» (contract §5.3, mockup `v3.js:480-640`): ONE side sheet
 * with Para, the destination, Título, Mensaje and the app preview. Sending asks
 * first with the number of people it reaches.
 */
export function ComposeSheet({
  kinds,
  anchor,
  place,
  isSystem,
  prefill,
  dismissHref,
}: {
  kinds: readonly ComposeKind[];
  /** Viewer's node for «Por territorio y rol»; null when that destination is not allowed or failed. */
  anchor: NotificationDestinations | null;
  /** Viewer's territory name, for «Todos». */
  place: string;
  isSystem: boolean;
  prefill: ComposePrefill | null;
  /** Direct load: replace the URL with the list instead of popping. */
  dismissHref?: string;
}) {
  const t = useTranslations("notifications.compose");
  const td = useTranslations("notifications.dest");
  const router = useRouter();
  const { n } = useNumber();
  const [open, setOpen] = useState(true);
  const [draft, setDraft] = useState<ComposeDraft>(() => {
    const base = emptyDraft(kinds);
    if (!prefill) return base;
    const kind = prefill.kind && kinds.includes(prefill.kind) ? prefill.kind : base.kind;
    return {
      ...base,
      kind,
      title: prefill.title,
      body: prefill.body,
      audience: prefill.audience ?? base.audience,
      clubTypeId: kind === "territory_role" ? prefill.clubTypeId : null,
    };
  });
  const [showErrors, setShowErrors] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [preview, setPreview] = useState<NotificationAudiencePreview | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const requestId = useRef(newRequestId());
  const previewRequest = useRef(0);

  const patch = useCallback((next: Partial<ComposeDraft>) => setDraft((d) => ({ ...d, ...next })), []);
  const onTerritory = useCallback((territory: TerritoryStep[]) => patch({ territory }), [patch]);
  const onClubType = useCallback((clubTypeId: number | null) => patch({ clubTypeId }), [patch]);

  const target = territoryTarget(draft.territory);
  const targetLevel = target?.level ?? null;
  const targetId = target?.id ?? null;
  useEffect(() => {
    const id = ++previewRequest.current;
    if (draft.kind === "user" || (draft.kind === "territory_role" && (targetLevel === null || targetId === null))) {
      // Nothing to count until a destination is chosen.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreview(null);
      setPreviewFailed(false);
      return;
    }
    const query =
      draft.kind === "all"
        ? ({ kind: "all" } as const)
        : {
            kind: "territory_role" as const,
            level: targetLevel!,
            id: targetId!,
            club_type_id: draft.clubTypeId,
            audience: draft.audience,
          };
    setPreviewFailed(false);
    getNotificationAudience(query)
      .then((next) => {
        if (id !== previewRequest.current) return;
        setPreview(next);
        if (draft.kind === "territory_role") {
          const audience = pickAudience(draft.audience, next.by_audience);
          if (audience !== draft.audience) patch({ audience });
        }
      })
      .catch(() => {
        if (id === previewRequest.current) {
          setPreview(null);
          setPreviewFailed(true);
        }
      });
  }, [draft.kind, targetLevel, targetId, draft.clubTypeId, draft.audience, patch]);

  const errors: ComposeErrors = useMemo(() => (showErrors ? validateDraft(draft) : {}), [draft, showErrors]);
  const reach = reachOf(draft, preview);
  const emptyAudience = draft.kind !== "user" && reach !== null && reach.people === 0;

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

  function trySend() {
    setShowErrors(true);
    if (Object.keys(validateDraft(draft)).length > 0) {
      const first = document.querySelector<HTMLElement>("[data-compose] [aria-invalid='true']");
      first?.focus();
      return;
    }
    if (emptyAudience || (draft.kind !== "user" && !reach)) return;
    setConfirming(true);
  }

  async function send() {
    const base = { title: draft.title, body: draft.body, clientRequestId: requestId.current };
    let input: SendNotificationInput;
    if (draft.kind === "user") input = { ...base, kind: "user", userId: draft.person!.user_id };
    else if (draft.kind === "all") input = { ...base, kind: "all" };
    else
      input = {
        ...base,
        kind: "territory_role",
        level: target!.level,
        id: target!.id,
        clubTypeId: draft.clubTypeId,
        audience: draft.audience,
      };
    const result = await sendNotificationAction(input);
    if (!result.ok) {
      if (result.code && TOAST_CODES.has(result.code)) {
        // B1: queue down (503) or a reused request id (403): the backend's own words, then back to the draft.
        toast.error(result.error);
        if (result.code === "NOTIF_SEND_FORBIDDEN") requestId.current = newRequestId();
        setConfirming(false);
        return;
      }
      throw new Error(result.error);
    }
    toast.success(result.queued ? t("queuedToast", { count: result.people }) : t("sentToast", { count: result.people }));
    setConfirming(false);
    close(`${LIST_HREF}?send=${result.logId}`);
  }

  const people = reach?.people ?? 0;
  const counts = preview?.by_audience ?? null;
  const allLine = isSystem ? t("allSystem") : t("allIn", { place });
  const destWords =
    draft.kind === "user"
      ? (draft.person?.name ?? "")
      : draft.kind === "all"
        ? isSystem
          ? td("allSystem")
          : td("allIn", { name: place })
        : `${td(`audienceShort.${draft.audience}`)} · ${draft.territory[draft.territory.length - 1]?.name ?? ""}`;

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? undefined : close())}>
      <SheetContent
        data-compose
        className="flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[880px]"
      >
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg font-semibold tracking-tight">{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid gap-8 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <form
              noValidate
              className="space-y-6"
              onSubmit={(event) => {
                event.preventDefault();
                trySend();
              }}
              id="compose-form"
            >
              {kinds.length > 1 ? (
                <fieldset className="space-y-2">
                  <legend className="mb-2 text-sm font-medium">{t("to")}</legend>
                  <RadioGroup
                    value={draft.kind}
                    onValueChange={(value) => patch({ kind: value as ComposeKind })}
                    className="grid gap-2 sm:grid-cols-3"
                  >
                    {kinds.map((kind) => (
                      <Label
                        key={kind}
                        htmlFor={`compose-kind-${kind}`}
                        className={cn(
                          "flex cursor-pointer items-start gap-2.5 rounded-xl bg-card p-3 font-normal shadow-card has-[[data-state=checked]]:ring-2 has-[[data-state=checked]]:ring-primary",
                        )}
                      >
                        <RadioGroupItem id={`compose-kind-${kind}`} value={kind} className="mt-0.5" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-foreground">{td(`kind.${kind}`)}</span>
                          <span className="block text-xs text-muted-foreground">{t(`kindHint.${kind}`)}</span>
                        </span>
                      </Label>
                    ))}
                  </RadioGroup>
                </fieldset>
              ) : (
                <p className="text-sm">
                  <span className="text-muted-foreground">{t("to")}: </span>
                  <span className="font-medium text-foreground">{td(`kind.${draft.kind}`)}</span>
                </p>
              )}

              {draft.kind === "user" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="compose-person">{t("person.label")}</Label>
                  <ComposePerson
                    value={draft.person}
                    initialQuery={prefill?.person && !draft.person ? prefill.person.name : ""}
                    onChange={(person: NotificationPerson | null) => patch({ person })}
                    invalid={Boolean(errors.person)}
                    errorId="compose-person-error"
                  />
                  {errors.person ? (
                    <p id="compose-person-error" className="text-sm text-destructive">
                      {t("errors.person")}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {draft.kind === "territory_role" ? (
                anchor ? (
                  <div className="space-y-4">
                    <ComposeTerritory
                      anchor={anchor}
                      initialPath={prefill?.path ?? []}
                      clubTypeId={draft.clubTypeId}
                      onChange={onTerritory}
                      onClubTypeChange={onClubType}
                      invalid={Boolean(errors.territory)}
                      errorId="compose-territory-error"
                    />
                    {errors.territory ? (
                      <p id="compose-territory-error" className="text-sm text-destructive">
                        {t("errors.territory")}
                      </p>
                    ) : null}
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">{t("audience")}</legend>
                      <RadioGroup
                        value={draft.audience}
                        onValueChange={(value) => patch({ audience: value as NotificationAudience })}
                        className="grid gap-2 sm:grid-cols-2"
                      >
                        {NOTIFICATION_AUDIENCES.map((audience) => {
                          const count = counts ? (counts[audience] ?? 0) : null;
                          const disabled = count === 0;
                          return (
                            <Label
                              key={audience}
                              htmlFor={`compose-audience-${audience}`}
                              className={cn(
                                "flex items-start gap-2.5 rounded-xl bg-card p-3 font-normal shadow-card has-[[data-state=checked]]:ring-2 has-[[data-state=checked]]:ring-primary",
                                disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                              )}
                            >
                              <RadioGroupItem
                                id={`compose-audience-${audience}`}
                                value={audience}
                                disabled={disabled}
                                className="mt-0.5"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-baseline justify-between gap-2 text-sm font-medium text-foreground">
                                  {td(`audience.${audience}`)}
                                  {count !== null ? (
                                    <span className="text-xs font-normal text-muted-foreground tabular-nums">
                                      {n(count)}
                                    </span>
                                  ) : null}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                  {td(`audienceHint.${audience}`)}
                                </span>
                              </span>
                            </Label>
                          );
                        })}
                      </RadioGroup>
                    </fieldset>
                  </div>
                ) : (
                  <InlineNotice>{t("territoryUnavailable")}</InlineNotice>
                )
              ) : null}

              {draft.kind === "all" ? <p className="text-sm text-foreground">{allLine}</p> : null}

              <div aria-live="polite" className="text-sm">
                {previewFailed ? (
                  <span className="text-muted-foreground">{t("reachError")}</span>
                ) : emptyAudience ? (
                  <InlineNotice tone="warning">{t("errors.NOTIF_AUDIENCE_EMPTY")}</InlineNotice>
                ) : reach ? (
                  <span className="text-muted-foreground">
                    {t.rich("reach", {
                      count: reach.people,
                      people: n(reach.people),
                      withApp: n(reach.withApp),
                      inboxOnly: n(reach.inboxOnly),
                      b: (chunks) => <b className="font-semibold text-foreground">{chunks}</b>,
                    })}
                  </span>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="compose-title">{t("titleLabel")}</Label>
                  <span className="text-xs text-muted-foreground tabular-nums" aria-hidden>
                    {draft.title.length}/{TITLE_MAX}
                  </span>
                </div>
                <Input
                  id="compose-title"
                  maxLength={TITLE_MAX}
                  value={draft.title}
                  placeholder={t("titlePlaceholder")}
                  aria-invalid={errors.title || undefined}
                  aria-describedby={errors.title ? "compose-title-error" : undefined}
                  onChange={(event) => patch({ title: event.target.value })}
                />
                {errors.title ? (
                  <p id="compose-title-error" className="text-sm text-destructive">
                    {t("errors.title")}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="compose-body">{t("bodyLabel")}</Label>
                  <span className="text-xs text-muted-foreground tabular-nums" aria-hidden>
                    {draft.body.length}/{BODY_MAX}
                  </span>
                </div>
                <Textarea
                  id="compose-body"
                  rows={5}
                  maxLength={BODY_MAX}
                  value={draft.body}
                  placeholder={t("bodyPlaceholder")}
                  aria-invalid={errors.body || undefined}
                  aria-describedby={errors.body ? "compose-body-error" : "compose-body-hint"}
                  onChange={(event) => patch({ body: event.target.value })}
                />
                {errors.body ? (
                  <p id="compose-body-error" className="text-sm text-destructive">
                    {t("errors.body")}
                  </p>
                ) : (
                  <p id="compose-body-hint" className="text-xs text-muted-foreground">
                    {t("bodyHint", { count: BODY_PREVIEW_CLAMP })}
                  </p>
                )}
              </div>
            </form>

            <aside className="space-y-2 lg:sticky lg:top-0 lg:self-start">
              <h3 className="text-sm font-semibold text-foreground">{t("preview")}</h3>
              <AppPreview
                badge={draft.kind === "user" ? "personal" : draft.kind === "all" ? "announcement" : "club"}
                title={draft.title}
                body={draft.body}
                time={t("now")}
                note={draft.body.length > BODY_PREVIEW_CLAMP ? t("previewClamp") : undefined}
              />
            </aside>
          </div>
        </div>

        <SheetFooter className="flex-row items-center justify-between gap-3 border-t px-6 py-4">
          <span className="min-w-0 truncate text-sm text-muted-foreground">
            {reach && !emptyAudience ? t("footerReach", { count: reach.people, people: n(reach.people) }) : null}
          </span>
          <span className="flex shrink-0 gap-2">
            <Button type="button" variant="outline" onClick={() => close()}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="compose-form" disabled={emptyAudience}>
              <Send aria-hidden />
              {t("send")}
            </Button>
          </span>
        </SheetFooter>
      </SheetContent>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("confirm.title", { count: people, people: n(people) })}
        description={t("confirm.description")}
        confirmLabel={t("confirm.action")}
        summary={
          <span className="flex flex-col gap-0.5">
            <span className="font-medium text-foreground">{draft.title.trim()}</span>
            <span className="text-xs">{t("confirm.to", { dest: destWords })}</span>
          </span>
        }
        onConfirm={send}
      />
    </Sheet>
  );
}
