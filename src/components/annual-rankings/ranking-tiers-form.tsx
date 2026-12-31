"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";

import { FormModalBody, FormModalFooter, useFormModal } from "@/components/shared/form-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bandsFromThresholds, configReturnHref, tierThresholds } from "@/lib/annual-rankings/progress-scope";
import { updateRankingTier, type RankingTier } from "@/lib/api/annual-rankings";

/**
 * «Editar porcentajes»: the lower bound of each national recognition as a share
 * of the maximum. The API stores band widths, so the form converts «desde %»
 * back to bands and sends only the tiers that changed.
 */
export function RankingTiersForm({ tiers }: { tiers: readonly RankingTier[] }) {
  const t = useTranslations("evaluation.progress.annual.tiersForm");
  // Direct load: back to Configuración with the level and filters the route carried.
  const modal = useFormModal(configReturnHref(useSearchParams()));
  const ordered = [...tiers].filter((tier) => tier.active).sort((a, b) => a.sort_order - b.sort_order);
  const initial = tierThresholds(ordered, null);
  const [drafts, setDrafts] = useState<string[]>(() => initial.map((tier) => String(tier.fromPct)));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function validate(values: number[]): string | null {
    if (values.some((value) => !Number.isFinite(value) || value <= 0 || value >= 100)) return t("range");
    if (values.some((value, index) => index > 0 && value >= (values[index - 1] ?? 100))) return t("descending");
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = drafts.map((draft) => Number(draft));
    const problem = validate(values);
    if (problem) {
      setError(problem);
      return;
    }
    const bands = bandsFromThresholds(values);
    const changed = ordered
      .map((tier, index) => ({ tier, band: bands[index] ?? tier.band_percentage }))
      .filter(({ tier, band }) => Number(tier.band_percentage) !== band);
    if (changed.length === 0) {
      modal.close();
      return;
    }

    setSaving(true);
    setError(null);
    for (const { tier, band } of changed) {
      try {
        await updateRankingTier(tier.ranking_tier_id, {
          name: tier.name,
          band_percentage: band,
          color: tier.color,
          icon: tier.icon,
          sort_order: tier.sort_order,
          active: tier.active,
        });
      } catch (cause) {
        setSaving(false);
        setError(
          t("saveFailed", { tier: tier.name }) + (cause instanceof Error && cause.message ? ` ${cause.message}` : ""),
        );
        return;
      }
    }
    setSaving(false);
    toast.success(t("saved"));
    modal.complete();
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <FormModalBody>
        <div className="space-y-4">
          <p className="flex gap-2 text-sm text-foreground">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            {t("warning")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {ordered.map((tier, index) => (
              <div key={tier.ranking_tier_id} className="space-y-2">
                <Label htmlFor={`tier-${tier.ranking_tier_id}`}>{t("fromLabel", { tier: tier.name })}</Label>
                <Input
                  id={`tier-${tier.ranking_tier_id}`}
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={99}
                  value={drafts[index] ?? ""}
                  onChange={(event) =>
                    setDrafts((prev) => prev.map((value, i) => (i === index ? event.target.value : value)))
                  }
                  className="tabular-nums"
                />
              </div>
            ))}
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      </FormModalBody>
      <FormModalFooter>
        <Button type="button" variant="outline" onClick={modal.close} disabled={saving}>
          {t("cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {t("save")}
        </Button>
      </FormModalFooter>
    </form>
  );
}
