"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ClubTypeRef, ResourceCategory, ResourceOverview, ResourceUpdate } from "@/lib/api/resources";
import { TITLE_MAX, isHttpsUrl } from "@/lib/resources/resource-display";

export const EDIT_FORM_ID = "resource-edit-form";
const NONE = "none";

type Errors = Partial<Record<"title" | "url" | "text", true>>;

/**
 * «Datos» edited in place (contract §3.6 `UpdateResourceDto`): title,
 * description, link or text, category and club type. Type and scope stay.
 * Submits through the sheet footer («Guardar cambios», `form={EDIT_FORM_ID}`).
 */
export function ResourceEditForm({
  resource,
  categories,
  clubTypes,
  disabled,
  onSubmit,
}: {
  resource: ResourceOverview;
  categories: ResourceCategory[];
  clubTypes: ClubTypeRef[];
  disabled: boolean;
  onSubmit: (update: ResourceUpdate) => void;
}) {
  const t = useTranslations("ops.resources.edit");
  const [title, setTitle] = useState(resource.title);
  const [description, setDescription] = useState(resource.description ?? "");
  const [url, setUrl] = useState(resource.external_url ?? "");
  const [content, setContent] = useState(resource.content ?? "");
  const [categoryId, setCategoryId] = useState(resource.resource_category_id ? String(resource.resource_category_id) : NONE);
  const [clubTypeId, setClubTypeId] = useState(resource.club_type_id ? String(resource.club_type_id) : NONE);
  const [errors, setErrors] = useState<Errors>({});

  // Active categories, plus the current one even if it was deactivated.
  const options = categories.filter(
    (category) => category.active || category.resource_category_id === resource.resource_category_id,
  );
  if (
    resource.resource_category_id &&
    !options.some((category) => category.resource_category_id === resource.resource_category_id) &&
    resource.resource_categories?.name
  ) {
    options.push({
      resource_category_id: resource.resource_category_id,
      name: resource.resource_categories.name,
      description: null,
      active: false,
    });
  }

  function submit() {
    const next: Errors = {};
    if (!title.trim()) next.title = true;
    if (resource.resource_type === "video_link" && !isHttpsUrl(url)) next.url = true;
    if (resource.resource_type === "text" && !content.trim()) next.text = true;
    setErrors(next);
    if (Object.keys(next).length > 0) {
      window.setTimeout(() => document.querySelector<HTMLElement>(`#${EDIT_FORM_ID} [aria-invalid='true']`)?.focus(), 0);
      return;
    }
    const update: ResourceUpdate = {
      title: title.trim(),
      description: description.trim(),
      resource_category_id: categoryId === NONE ? null : Number(categoryId),
      club_type_id: clubTypeId === NONE ? null : Number(clubTypeId),
    };
    if (resource.resource_type === "video_link") update.external_url = url.trim();
    if (resource.resource_type === "text") update.content = content.trim();
    onSubmit(update);
  }

  return (
    <form
      id={EDIT_FORM_ID}
      noValidate
      className="space-y-4 rounded-xl bg-card p-4 shadow-card"
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled) submit();
      }}
    >
      <fieldset disabled={disabled} className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="edit-title">{t("title")}</Label>
            <span className="text-xs text-muted-foreground tabular-nums" aria-hidden>
              {title.length} / {TITLE_MAX}
            </span>
          </div>
          <Input
            id="edit-title"
            maxLength={TITLE_MAX}
            autoComplete="off"
            value={title}
            aria-invalid={errors.title || undefined}
            aria-describedby={errors.title ? "edit-title-error" : undefined}
            onChange={(event) => setTitle(event.target.value)}
          />
          {errors.title ? (
            <p id="edit-title-error" className="text-sm text-destructive">
              {t("titleRequired")}
            </p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-description">
            {t("description")} <span className="font-normal text-muted-foreground">{t("optional")}</span>
          </Label>
          <Textarea id="edit-description" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
        {resource.resource_type === "video_link" ? (
          <div className="space-y-1.5">
            <Label htmlFor="edit-url">{t("url")}</Label>
            <Input
              id="edit-url"
              type="url"
              inputMode="url"
              value={url}
              aria-invalid={errors.url || undefined}
              aria-describedby={errors.url ? "edit-url-error" : undefined}
              onChange={(event) => setUrl(event.target.value)}
            />
            {errors.url ? (
              <p id="edit-url-error" className="text-sm text-destructive">
                {t("urlInvalid")}
              </p>
            ) : null}
          </div>
        ) : null}
        {resource.resource_type === "text" ? (
          <div className="space-y-1.5">
            <Label htmlFor="edit-text">{t("text")}</Label>
            <Textarea
              id="edit-text"
              rows={5}
              value={content}
              aria-invalid={errors.text || undefined}
              aria-describedby={errors.text ? "edit-text-error" : undefined}
              onChange={(event) => setContent(event.target.value)}
            />
            {errors.text ? (
              <p id="edit-text-error" className="text-sm text-destructive">
                {t("textRequired")}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="edit-category">{t("category")}</Label>
            <Select value={categoryId} onValueChange={setCategoryId} disabled={disabled}>
              <SelectTrigger id="edit-category" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{t("noCategory")}</SelectItem>
                {options.map((category) => (
                  <SelectItem key={category.resource_category_id} value={String(category.resource_category_id)}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-club-type">{t("clubType")}</Label>
            <Select value={clubTypeId} onValueChange={setClubTypeId} disabled={disabled}>
              <SelectTrigger id="edit-club-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{t("allClubs")}</SelectItem>
                {clubTypes.map((clubType) => (
                  <SelectItem key={clubType.club_type_id} value={String(clubType.club_type_id)}>
                    {clubType.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t("fixedNote")}</p>
      </fieldset>
    </form>
  );
}
