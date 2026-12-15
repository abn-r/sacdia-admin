"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ResourceOverview } from "@/lib/api/resources";
import { extensionOf } from "@/lib/resources/resource-display";
import { TypeTile, useResourceWords } from "./resource-bits";

/**
 * What the file looks like, inside the sheet: the image itself, an audio
 * player, the link, the text, or a document card with its name and size.
 * The signed URL comes with the overview (15 min).
 */
export function ResourcePreview({ resource }: { resource: ResourceOverview }) {
  const t = useTranslations("ops.resources.sheet");
  const words = useResourceWords();
  const url = resource.active ? resource.signed_url : null;
  const caption = (left: string, right?: string | null) => (
    <figcaption className="flex items-center justify-between gap-3 border-t px-4 py-2 text-xs text-muted-foreground">
      <span className="truncate tabular-nums">{left}</span>
      {right ? <span className="min-w-0 truncate">{right}</span> : null}
    </figcaption>
  );

  if (resource.resource_type === "image" && url) {
    return (
      <figure className="overflow-hidden rounded-xl bg-card shadow-card">
        {/* Signed R2 URL that expires; next/image cannot cache it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={resource.title} className="max-h-72 w-full bg-muted object-contain" />
        {caption(words.meta(resource), resource.file_name)}
      </figure>
    );
  }

  if (resource.resource_type === "audio" && url) {
    return (
      <figure className="overflow-hidden rounded-xl bg-card shadow-card">
        <div className="px-4 py-4">
          <audio controls preload="none" src={url} className="w-full" aria-label={resource.title} />
        </div>
        {caption(words.meta(resource), resource.file_name)}
      </figure>
    );
  }

  if (resource.resource_type === "video_link") {
    return (
      <figure className="overflow-hidden rounded-xl bg-card shadow-card">
        <div className="flex items-center gap-3 px-4 py-4">
          <TypeTile type="video_link" size="lg" />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">{words.meta(resource)}</span>
            <span className="block break-all text-xs text-muted-foreground">{resource.external_url}</span>
          </span>
        </div>
      </figure>
    );
  }

  if (resource.resource_type === "text") {
    const text = resource.content ?? "";
    return (
      <figure className="overflow-hidden rounded-xl bg-card shadow-card">
        <div className="max-h-64 overflow-y-auto whitespace-pre-line px-4 py-3 text-sm text-foreground">{text}</div>
        {caption(t("textInApp"), t("textChars", { count: text.length }))}
      </figure>
    );
  }

  const ext = extensionOf(resource.file_name);
  return (
    <figure className="overflow-hidden rounded-xl bg-card shadow-card">
      <div className="flex items-center gap-3 px-4 py-4">
        <TypeTile type={resource.resource_type} size="lg" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">{resource.file_name ?? resource.title}</span>
          <span className="block text-xs text-muted-foreground tabular-nums">
            {ext ? words.meta(resource) : t("noFile")}
          </span>
        </span>
      </div>
    </figure>
  );
}

/**
 * «Cómo lo ve un miembro» (mockup `v2.js:981-1007`, `:1055-1056`): the app's
 * Recursos screen as a member of the scope node sees it, this one first.
 */
export function MemberView({ resource }: { resource: ResourceOverview }) {
  const t = useTranslations("ops.resources");
  const words = useResourceWords();
  const view = resource.member_view;
  if (!view) return null;
  const cards = [
    { resource_id: resource.resource_id, title: resource.title, resource_type: resource.resource_type, focus: true },
    ...view.sample.filter((item) => item.resource_id !== resource.resource_id).map((item) => ({ ...item, focus: false })),
  ].slice(0, 6);
  const place = view.scope_name ?? words.scopeName(resource);
  const line =
    resource.scope_level === "system"
      ? t("sheet.memberLineSystem", { count: view.others })
      : t("sheet.memberLine", { name: place, count: view.others });

  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={t("sheet.memberAria", { count: view.others + 1 })}
        className="mx-auto w-full max-w-[19rem] space-y-3 rounded-2xl bg-muted/60 p-3"
      >
        <p className="text-sm font-semibold text-foreground">{t("title")}</p>
        <p className="flex items-center gap-2 rounded-lg bg-background px-3 py-1.5 text-xs text-muted-foreground">
          <Search aria-hidden className="size-3.5" />
          {t("sheet.memberSearch")}
        </p>
        <ul className="grid grid-cols-2 gap-2">
          {cards.map((card) => (
            <li
              key={card.resource_id}
              className={
                card.focus
                  ? "space-y-1.5 rounded-lg bg-background p-2 ring-2 ring-primary"
                  : "space-y-1.5 rounded-lg bg-background p-2"
              }
            >
              <TypeTile type={card.resource_type} />
              <span className="line-clamp-2 block text-xs font-medium text-foreground">{card.title}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-muted-foreground">
        {resource.active ? line : t("sheet.memberDeleted")}
      </p>
    </div>
  );
}
