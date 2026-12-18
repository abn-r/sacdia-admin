"use client";

import { type ReactNode, useState } from "react";
import { useTranslations } from "next-intl";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  type CatalogLocale,
  type CatalogTranslation,
  CATALOG_LOCALES,
} from "@/lib/types/catalog-translation";

// ─── Tab metadata ─────────────────────────────────────────────────────────────

const LOCALE_LABELS: Record<CatalogLocale, string> = {
  "pt-BR": "Português",
  en: "English",
  fr: "Français",
};

/** Tab order shown to the admin: Español, English, Português, Français. */
const TAB_ORDER: readonly CatalogLocale[] = ["en", "pt-BR", "fr"];

// ─── Second-field configuration ───────────────────────────────────────────────

/** Describes the optional second translatable field shown in non-es tabs. */
export interface SecondFieldConfig {
  /** The FormData/JSON key for this field. */
  key: "description" | "ideal";
  /** Label shown above the input. */
  label: string;
  /** When true renders a Textarea; otherwise an Input. Default: true. */
  multiline?: boolean;
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface TranslationsTabsFieldProps {
  /** Caller provides the es fields (any form pattern: FormData inputs or controlled). */
  esContent: ReactNode;
  /** Controlled translations array (non-es locales only). */
  translations: CatalogTranslation[];
  onTranslationsChange: (translations: CatalogTranslation[]) => void;
  /**
   * Whether to show a second field (description or ideal) in non-es tabs.
   * Default true — renders description with a Textarea.
   *
   * Pass false to suppress the second field.
   * Pass a `SecondFieldConfig` object to customise the key and label —
   * e.g. `{ key: 'ideal', label: 'Ideal', multiline: true }` for club-ideals.
   *
   * Backwards-compatible: existing consumers that pass `includeDescription={false}`
   * keep working unchanged (no second field rendered).
   */
  includeDescription?: boolean | SecondFieldConfig;
  /**
   * When set, emit hidden <input> elements for FormData mode.
   * The name format will be `{prefix}[N][locale]`, `{prefix}[N][name]`, etc.
   * Also emits a `translations_dirty` hidden input ('1' | '0') so server
   * actions can detect whether the admin actually touched a non-es tab.
   */
  fieldNamePrefix?: string;
  /**
   * Emits hidden `translation_<locale>_name` / `translation_<locale>_description`
   * inputs (one pair per locale) for the catalog server actions that read that
   * flat shape (divisions, churches, honors, honor categories).
   */
  legacyFieldNames?: boolean;
  /**
   * `tabs` (default): Español plus one tab per language. `grid`: the Spanish
   * fields, then every language at once as a compact grid (name and optional
   * second field per language; stacked on a phone). Same state, same field
   * names, same parsing: only the layout changes.
   */
  layout?: "tabs" | "grid";
  /** Disable all inputs (loading state). */
  disabled?: boolean;
  /**
   * Called when the dirty state changes — i.e. the first time the admin
   * directly edits a non-es input. Programmatic updates via
   * `onTranslationsChange` from the parent do NOT trigger this.
   */
  onDirtyChange?: (dirty: boolean) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getEntry(
  translations: CatalogTranslation[],
  locale: CatalogLocale,
): CatalogTranslation | undefined {
  return translations.find((t) => t.locale === locale);
}

function updateTranslations(
  translations: CatalogTranslation[],
  locale: CatalogLocale,
  field: "name" | "description" | "ideal",
  value: string,
): CatalogTranslation[] {
  // Kept as typed (a trailing space must survive the next keystroke in a
  // controlled input); the server actions trim what they read.
  const trimmed = value.trim() ? value : "";
  const existing = translations.find((t) => t.locale === locale);

  if (existing) {
    const updated = { ...existing, [field]: trimmed || null };
    // Remove entry entirely when all known fields are empty/null
    const hasName = Boolean(updated.name);
    const hasDescription = Boolean(updated.description);
    const hasIdeal = Boolean(updated.ideal);
    if (!hasName && !hasDescription && !hasIdeal) {
      return translations.filter((t) => t.locale !== locale);
    }
    return translations.map((t) => (t.locale === locale ? updated : t));
  }

  // No existing entry — create only if value is non-empty
  if (!trimmed) return translations;
  return [...translations, { locale, [field]: trimmed }];
}

/**
 * Resolves the `includeDescription` prop to a normalised descriptor.
 * Returns null when no second field should be shown.
 */
function resolveSecondField(
  includeDescription: boolean | SecondFieldConfig | undefined,
  descriptionLabel: string,
): SecondFieldConfig | null {
  if (includeDescription === false) return null;
  if (typeof includeDescription === "object") return includeDescription;
  // true or undefined — default to description Textarea
  return { key: "description", label: descriptionLabel, multiline: true };
}

// ─── Hidden inputs for FormData mode ─────────────────────────────────────────

function FormDataHiddenInputs({
  prefix,
  translations,
  secondField,
}: {
  prefix: string;
  translations: CatalogTranslation[];
  secondField: SecondFieldConfig | null;
}) {
  // Only emit entries that have at least one non-empty field
  const nonEmpty = translations.filter(
    (t) =>
      Boolean(t.name) ||
      Boolean(t.description) ||
      Boolean(t.ideal),
  );

  return (
    <>
      {nonEmpty.map((entry, idx) => (
        <span key={entry.locale}>
          <input
            type="hidden"
            name={`${prefix}[${idx}][locale]`}
            value={entry.locale}
          />
          {entry.name != null && entry.name !== "" && (
            <input
              type="hidden"
              name={`${prefix}[${idx}][name]`}
              value={entry.name}
            />
          )}
          {secondField?.key === "description" &&
            entry.description != null &&
            entry.description !== "" && (
              <input
                type="hidden"
                name={`${prefix}[${idx}][description]`}
                value={entry.description}
              />
            )}
          {secondField?.key === "ideal" &&
            entry.ideal != null &&
            entry.ideal !== "" && (
              <input
                type="hidden"
                name={`${prefix}[${idx}][ideal]`}
                value={entry.ideal}
              />
            )}
        </span>
      ))}
    </>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function TranslationsTabsField({
  esContent,
  translations,
  onTranslationsChange,
  includeDescription = true,
  fieldNamePrefix,
  legacyFieldNames = false,
  layout = "tabs",
  disabled = false,
  onDirtyChange,
}: TranslationsTabsFieldProps) {
  const t = useTranslations("translations");
  const [dirty, setDirty] = useState(false);

  const secondField = resolveSecondField(includeDescription, t("label_description"));

  function markDirty() {
    if (!dirty) {
      setDirty(true);
      onDirtyChange?.(true);
    }
  }

  function handleChange(
    locale: CatalogLocale,
    field: "name" | "description" | "ideal",
    value: string,
  ) {
    markDirty();
    onTranslationsChange(updateTranslations(translations, locale, field, value));
  }

  const hiddenInputs = (
    <>
      {legacyFieldNames
        ? CATALOG_LOCALES.map((locale) => {
            const entry = getEntry(translations, locale);
            return (
              <span key={locale} hidden>
                <input type="hidden" name={`translation_${locale}_name`} value={entry?.name ?? ""} />
                <input
                  type="hidden"
                  name={`translation_${locale}_description`}
                  value={entry?.description ?? ""}
                />
                {secondField?.key === "ideal" ? (
                  <input type="hidden" name={`translation_${locale}_ideal`} value={entry?.ideal ?? ""} />
                ) : null}
              </span>
            );
          })
        : null}

      {/* Hidden inputs for FormData serialization */}
      {(fieldNamePrefix || legacyFieldNames) && (
        <input type="hidden" name="translations_dirty" value={dirty ? "1" : "0"} />
      )}
      {fieldNamePrefix && (
        <FormDataHiddenInputs
          prefix={fieldNamePrefix}
          translations={translations}
          secondField={secondField}
        />
      )}
    </>
  );

  if (layout === "grid") {
    const secondValue = (entry: CatalogTranslation | undefined) =>
      secondField?.key === "ideal" ? (entry?.ideal ?? "") : (entry?.description ?? "");
    return (
      <div className="space-y-5">
        <div>{esContent}</div>
        <fieldset className="space-y-3 border-0 p-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <legend className="float-left mr-auto p-0 text-sm font-semibold">{t("grid_title")}</legend>
            <p className="text-xs text-muted-foreground">{t("grid_hint")}</p>
          </div>
          <div
            data-translations-grid=""
            className={cn(
              "grid gap-x-3 gap-y-4 md:gap-y-2",
              secondField ? "md:grid-cols-[120px_minmax(0,1fr)_minmax(0,1.4fr)]" : "md:grid-cols-[120px_minmax(0,1fr)]",
            )}
          >
            <span className="hidden text-xs text-muted-foreground md:block">{t("grid_language")}</span>
            <span className="hidden text-xs text-muted-foreground md:block">{t("label_name")}</span>
            {secondField ? (
              <span className="hidden text-xs text-muted-foreground md:block">{secondField.label}</span>
            ) : null}
            {TAB_ORDER.map((locale) => {
              const entry = getEntry(translations, locale);
              const language = LOCALE_LABELS[locale];
              return (
                <div key={locale} className="grid gap-2 md:contents">
                  <span className="text-sm font-medium md:pt-2 md:leading-[18px]">
                    {language}
                    <small className="block text-xs font-normal text-muted-foreground">
                      {entry?.name ? t("grid_translated") : t("grid_untranslated")}
                    </small>
                  </span>
                  <Input
                    id={`trans-${locale}-name`}
                    aria-label={t("grid_name_in", { label: t("label_name"), language })}
                    className="max-md:h-11"
                    value={entry?.name ?? ""}
                    onChange={(e) => handleChange(locale, "name", e.target.value)}
                    disabled={disabled}
                  />
                  {secondField ? (
                    secondField.multiline !== false ? (
                      <Textarea
                        id={`trans-${locale}-${secondField.key}`}
                        aria-label={t("grid_name_in", { label: secondField.label, language })}
                        rows={2}
                        value={secondValue(entry)}
                        onChange={(e) => handleChange(locale, secondField.key, e.target.value)}
                        disabled={disabled}
                      />
                    ) : (
                      <Input
                        id={`trans-${locale}-${secondField.key}`}
                        aria-label={t("grid_name_in", { label: secondField.label, language })}
                        className="max-md:h-11"
                        value={secondValue(entry)}
                        onChange={(e) => handleChange(locale, secondField.key, e.target.value)}
                        disabled={disabled}
                      />
                    )
                  ) : null}
                </div>
              );
            })}
          </div>
        </fieldset>
        {hiddenInputs}
      </div>
    );
  }

  return (
    <Tabs defaultValue="es">
      <TabsList>
        <TabsTrigger value="es">Español</TabsTrigger>
        {TAB_ORDER.map((locale) => (
          <TabsTrigger key={locale} value={locale}>
            {LOCALE_LABELS[locale]}
          </TabsTrigger>
        ))}
      </TabsList>

      {/* Spanish tab: caller-provided fields. Kept mounted (just hidden) so
          uncontrolled inputs still submit while another language tab is open. */}
      <TabsContent value="es" forceMount className="mt-4 data-[state=inactive]:hidden">
        {esContent}
      </TabsContent>

      {/* Non-es tabs */}
      {TAB_ORDER.map((locale) => {
        const entry = getEntry(translations, locale);
        return (
          <TabsContent key={locale} value={locale} className="mt-4">
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground">
                {t("helper_optional")}
              </p>

              <div className="space-y-2">
                <Label htmlFor={`trans-${locale}-name`}>{t("label_name")}</Label>
                <Input
                  id={`trans-${locale}-name`}
                  value={entry?.name ?? ""}
                  onChange={(e) => handleChange(locale, "name", e.target.value)}
                  disabled={disabled}
                  placeholder={`${t("label_name")} (${LOCALE_LABELS[locale]})`}
                />
              </div>

              {secondField && (
                <div className="space-y-2">
                  <Label htmlFor={`trans-${locale}-${secondField.key}`}>
                    {secondField.label}
                  </Label>
                  {secondField.multiline !== false ? (
                    <Textarea
                      id={`trans-${locale}-${secondField.key}`}
                      rows={3}
                      value={
                        secondField.key === "ideal"
                          ? (entry?.ideal ?? "")
                          : (entry?.description ?? "")
                      }
                      onChange={(e) =>
                        handleChange(locale, secondField.key, e.target.value)
                      }
                      disabled={disabled}
                      placeholder={`${secondField.label} (${LOCALE_LABELS[locale]})`}
                    />
                  ) : (
                    <Input
                      id={`trans-${locale}-${secondField.key}`}
                      value={
                        secondField.key === "ideal"
                          ? (entry?.ideal ?? "")
                          : (entry?.description ?? "")
                      }
                      onChange={(e) =>
                        handleChange(locale, secondField.key, e.target.value)
                      }
                      disabled={disabled}
                      placeholder={`${secondField.label} (${LOCALE_LABELS[locale]})`}
                    />
                  )}
                </div>
              )}
            </div>
          </TabsContent>
        );
      })}

      {hiddenInputs}
    </Tabs>
  );
}
