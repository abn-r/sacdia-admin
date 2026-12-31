"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowRight, Search } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import {
  getSystemConfigHistory,
  updateSystemConfig,
  type SystemConfig,
} from "@/lib/api/system-config";
import {
  dormantBecause,
  groupByTopic,
  matchesQuery,
  validateConfigValue,
} from "@/lib/system-config/variables";

import { VariableHistorySheet, type HistoryState } from "./variable-history-sheet";
import { VariableRow } from "./variable-row";
import { useVariableText, type FieldOption } from "./use-variable-text";

interface VariablesScreenProps {
  initialConfigs: SystemConfig[];
  /** Local fields the user can see (for the field-list variable). */
  fields: FieldOption[];
  /** Whoever can open the screen can save: the API checks the same admin role. */
  canWrite: boolean;
  /** Name shown as «Último cambio» right after the user saves. */
  currentUserName: string | null;
  currentUserId: string | null;
}

/**
 * Variables (V2): search, a warning for the ones nobody reads, sections by topic,
 * and rows that each save on their own after showing before → after. The effect
 * sentence follows the draft, so you read what the change will do before saving.
 */
export function VariablesScreen({
  initialConfigs,
  fields,
  canWrite,
  currentUserName,
  currentUserId,
}: VariablesScreenProps) {
  const t = useTranslations("admin.configuration.variables");
  const text = useVariableText(fields);

  const [configs, setConfigs] = useState(initialConfigs);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [reviewKey, setReviewKey] = useState<string | null>(null);
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [histories, setHistories] = useState<Record<string, HistoryState>>({});
  const requested = useRef(new Set<string>());

  const byKey = useMemo(() => new Map(configs.map((config) => [config.config_key, config])), [configs]);
  const valueOf = useCallback(
    (key: string) => drafts[key] ?? byKey.get(key)?.config_value,
    [drafts, byKey],
  );

  const loadHistory = useCallback(async (key: string, force = false) => {
    if (!force && requested.current.has(key)) return;
    requested.current.add(key);
    setHistories((prev) => ({ ...prev, [key]: { status: "loading" } }));
    try {
      const entries = await getSystemConfigHistory(key);
      setHistories((prev) => ({ ...prev, [key]: { status: "ok", entries } }));
    } catch {
      requested.current.delete(key);
      setHistories((prev) => ({ ...prev, [key]: { status: "error" } }));
    }
  }, []);

  const visible = useMemo(() => {
    return groupByTopic(configs)
      .map((group) => ({
        ...group,
        configs: group.configs.filter((config) =>
          matchesQuery(
            [
              text.label(config),
              config.config_key,
              config.description ?? "",
              t(`topics.${group.topic}`),
              ...(config.meta?.readers ?? []).map((reader) => t(`readers.${reader}`)),
            ],
            query,
          ),
        ),
      }))
      .filter((group) => group.configs.length > 0);
    // `text` changes identity each render but only reads messages already in `t`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configs, query, t]);

  function setDraft(config: SystemConfig, value: string) {
    setDrafts((prev) => {
      const next = { ...prev };
      if (value === config.config_value) delete next[config.config_key];
      else next[config.config_key] = value;
      return next;
    });
  }

  function undo(key: string) {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  const reviewConfig = reviewKey ? (byKey.get(reviewKey) ?? null) : null;
  const reviewValue = reviewConfig ? drafts[reviewConfig.config_key] : undefined;

  async function confirmSave() {
    if (!reviewConfig || reviewValue === undefined) return;
    const key = reviewConfig.config_key;
    try {
      await updateSystemConfig(key, { config_value: reviewValue.trim() });
    } catch (error) {
      // 400 SYSTEM_CONFIG_INVALID_VALUE and the rest: keep the dialog open with the reason.
      throw new Error(error instanceof ApiError && error.status < 500 && error.message ? error.message : t("saveFailed"));
    }
    const at = new Date().toISOString();
    setConfigs((prev) =>
      prev.map((config) =>
        config.config_key === key
          ? {
              ...config,
              config_value: reviewValue.trim(),
              updated_at: at,
              last_change: { at, actor_user_id: currentUserId, actor_name: currentUserName },
              change_count: (config.change_count ?? 0) + 1,
            }
          : config,
      ),
    );
    undo(key);
    toast.success(t("saved", { name: text.label(reviewConfig) }));
    // The history now has one more entry; drop the cached one so the sheet reloads it.
    requested.current.delete(key);
    setHistories((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  const historyConfig = historyKey ? (byKey.get(historyKey) ?? null) : null;
  const historyCount = (key: string): number | null => byKey.get(key)?.change_count ?? null;

  return (
    <div className="@container space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-semibold text-lg tracking-tight">{t("title")}</h2>
          <p className="max-w-prose text-muted-foreground text-sm">{t("description")}</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="pl-8"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Search}
          variant="no-results"
          title={t("noMatch.title")}
          description={t("noMatch.description")}
        />
      ) : (
        visible.map((group) => (
          <section
            key={group.topic}
            aria-labelledby={`topic-${group.topic}`}
            className="grid gap-4 @3xl:grid-cols-[200px_minmax(0,1fr)] @3xl:gap-8"
          >
            <div className="space-y-0.5">
              <h3 id={`topic-${group.topic}`} className="font-semibold text-base tracking-tight">
                {t(`topics.${group.topic}`)}
              </h3>
              <p className="text-muted-foreground text-sm">
                {t("topicCount", { count: group.configs.length })}
              </p>
            </div>
            <div className="@container/panel min-w-0 divide-y rounded-xl border bg-card text-card-foreground">
              {group.configs.map((config) => {
                const key = config.config_key;
                const value = drafts[key] ?? config.config_value;
                const dependency = dormantBecause(key, valueOf);
                const parent = dependency ? byKey.get(dependency.on) : undefined;
                const dirty = drafts[key] !== undefined;
                return (
                  <VariableRow
                    key={key}
                    config={config}
                    value={value}
                    dirty={dirty}
                    text={text}
                    fields={fields}
                    canWrite={canWrite}
                    dormantNote={
                      dependency && parent
                        ? t(`dormant.${dependency.reason}`, { name: text.label(parent) })
                        : null
                    }
                    error={dirty ? validateConfigValue(config, value) : null}
                    historyCount={historyCount(key)}
                    onChange={(next) => setDraft(config, next)}
                    onUndo={() => undo(key)}
                    onSave={() => setReviewKey(key)}
                    onOpenHistory={() => {
                      setHistoryKey(key);
                      void loadHistory(key);
                    }}
                  />
                );
              })}
            </div>
          </section>
        ))
      )}

      <ConfirmDialog
        open={reviewConfig !== null && reviewValue !== undefined}
        onOpenChange={(open) => {
          if (!open) setReviewKey(null);
        }}
        title={reviewConfig ? t("review.title", { name: text.label(reviewConfig) }) : ""}
        description={
          <div className="space-y-2">
            <p>{t("review.body")}</p>
            {reviewConfig?.meta?.impact === "high" ? (
              <p className="flex items-start gap-2 text-warning">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{t("review.highImpact")}</span>
              </p>
            ) : null}
          </div>
        }
        summary={
          reviewConfig && reviewValue !== undefined ? (
            <>
              <span className="flex flex-wrap items-center gap-1.5 text-foreground">
                <s className="text-muted-foreground">
                  {text.showValue(reviewConfig, reviewConfig.config_value)}
                </s>
                <ArrowRight aria-hidden="true" className="size-3.5" />
                <b className="font-medium">{text.showValue(reviewConfig, reviewValue)}</b>
              </span>
              <span>{text.effect(reviewConfig, reviewValue)}</span>
            </>
          ) : null
        }
        confirmLabel={t("save")}
        onConfirm={confirmSave}
      />

      <VariableHistorySheet
        config={historyConfig}
        state={historyKey ? histories[historyKey] : undefined}
        text={text}
        onRetry={() => historyKey && void loadHistory(historyKey, true)}
        onClose={() => setHistoryKey(null)}
      />
    </div>
  );
}
