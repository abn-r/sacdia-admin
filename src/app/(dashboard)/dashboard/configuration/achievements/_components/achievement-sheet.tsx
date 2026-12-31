"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Power, ListChecks } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { retroactiveAchievementAction } from "@/lib/achievements/actions";
import { parseCriteria } from "@/lib/achievements/rules";
import { editAchievementHref } from "@/lib/achievements/routes";
import type { AchievementRow, CategoryRow } from "@/lib/achievements/admin-list";
import { cn } from "@/lib/utils";

import { AchievementMedal } from "./achievement-medal";
import { useRuleWords } from "./rule-text";

interface AchievementSheetProps {
  row: AchievementRow | null;
  category: CategoryRow | null;
  /** Active achievements that ask for this one first. */
  dependents: AchievementRow[];
  canManage: boolean;
  /** Category the edit route hangs from. */
  fallbackCategoryId: number;
  pending: boolean;
  onClose: () => void;
  onTurnOff: () => void;
  onTurnOn: () => void;
}

/** One phone card: how a member sees it in the app (secret ones show as «Logro secreto» until earned). */
function AppCard({
  row,
  category,
  earned,
}: {
  row: AchievementRow;
  category: CategoryRow | null;
  earned: boolean;
}) {
  const t = useTranslations("achievements.sheet.app");
  const masked = row.secret && !earned;
  return (
    <figure className="space-y-1.5">
      <div className="flex items-start gap-3 rounded-xl border bg-card p-3">
        <AchievementMedal
          tier={row.tier}
          secret={masked}
          icon={category?.icon}
          imageUrl={masked ? null : row.badgeImageUrl}
          size={44}
        />
        <div className="min-w-0 space-y-1 text-sm">
          <b className="block font-medium">{masked ? t("secretTitle") : row.name}</b>
          <span className="block text-muted-foreground text-xs">
            {masked ? "???" : row.description}
          </span>
          {earned ? (
            <span className="block text-muted-foreground text-xs">
              {t("earned", { points: row.points })}
            </span>
          ) : (
            <span className="block h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <span className="block h-full w-2/5 rounded-full bg-primary-solid" />
            </span>
          )}
        </div>
      </div>
      <figcaption className="text-muted-foreground text-xs">
        {earned ? t("captionEarned") : t("captionProgress")}
      </figcaption>
    </figure>
  );
}

export function AchievementSheet({
  row,
  category,
  dependents,
  canManage,
  fallbackCategoryId,
  pending,
  onClose,
  onTurnOff,
  onTurnOn,
}: AchievementSheetProps) {
  const t = useTranslations("achievements.sheet");
  const tTier = useTranslations("achievements.cards.preview.tierLabels");
  const tType = useTranslations("achievements.rule.types");
  const words = useRuleWords();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewing, startReview] = useTransition();

  function runReview(target: AchievementRow) {
    startReview(async () => {
      const result = await retroactiveAchievementAction(target.id);
      if (result.ok) toast.success(t("retroactive.done", { count: result.usersQueued ?? 0 }));
      else toast.error(result.error ?? "");
      setReviewOpen(false);
    });
  }

  return (
    <Sheet open={row !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        side="right"
        className="flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
      >
        {row ? (
          <>
            <SheetHeader className="border-b px-6 py-5">
              <p className="text-muted-foreground text-xs">
                {t("context", { category: category?.name ?? t("noCategory") })}
              </p>
              <SheetTitle>{row.name}</SheetTitle>
              <SheetDescription>
                {t("sub", {
                  tier: tTier(row.tier),
                  points: row.points,
                  secret: row.secret ? "yes" : "no",
                  off: row.active ? "no" : "yes",
                })}
              </SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="flex items-start gap-4">
                <AchievementMedal
                  tier={row.tier}
                  secret={row.secret}
                  inactive={!row.active}
                  icon={category?.icon}
                  imageUrl={row.badgeImageUrl}
                  size={56}
                />
                <p className="text-sm">{row.description || t("noDescription")}</p>
              </div>

              <section className="space-y-1.5">
                <h3 className="font-medium text-sm">{t("how")}</h3>
                <RuleList row={row} words={words} t={t} />
                {row.prerequisiteName ? (
                  <p className="text-muted-foreground text-sm">
                    {t("needsBefore", { name: row.prerequisiteName })}
                  </p>
                ) : null}
                {dependents.length > 0 ? (
                  <p className="text-muted-foreground text-sm">
                    {t("askedBefore", { names: dependents.map((d) => `«${d.name}»`).join(", ") })}
                  </p>
                ) : null}
              </section>

              <section className="space-y-1.5">
                <h3 className="font-medium text-sm">{t("who")}</h3>
                <dl className="divide-y rounded-xl border text-sm">
                  <Fact label={t("facts.earned")} value={t("members", { count: row.earnedCount })} />
                  <Fact
                    label={t("facts.inProgress")}
                    value={row.inProgressCount > 0 ? t("members", { count: row.inProgressCount }) : t("nobody")}
                  />
                  <Fact label={t("facts.type")} value={tType(row.type)} />
                  <Fact label={t("facts.points")} value={t("pointsNote", { points: row.points })} />
                </dl>
                {canManage && row.active ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-muted-foreground text-sm">{t("retroactive.hint")}</p>
                    <Button type="button" variant="outline" size="sm" onClick={() => setReviewOpen(true)}>
                      <ListChecks aria-hidden="true" />
                      {t("retroactive.button")}
                    </Button>
                    <AlertDialog open={reviewOpen} onOpenChange={(open) => (reviewing ? undefined : setReviewOpen(open))}>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{t("retroactive.title", { name: row.name })}</AlertDialogTitle>
                          <AlertDialogDescription>{t("retroactive.body")}</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel disabled={reviewing}>{t("retroactive.cancel")}</AlertDialogCancel>
                          <Button type="button" loading={reviewing} onClick={() => runReview(row)}>
                            {t("retroactive.confirm")}
                          </Button>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                ) : null}
              </section>

              <section className="space-y-2">
                <h3 className="font-medium text-sm">{t("app.title")}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <AppCard row={row} category={category} earned={false} />
                  <AppCard row={row} category={category} earned />
                </div>
              </section>

              {!canManage ? (
                <p className="text-muted-foreground text-sm">{t("readOnly")}</p>
              ) : null}
            </div>

            {canManage ? (
              <div className={cn("flex items-center gap-2 border-t px-6 py-4")}>
                {row.active ? (
                  <Button type="button" variant="outline" disabled={pending} onClick={onTurnOff}>
                    <Power aria-hidden="true" />
                    {t("turnOff")}
                  </Button>
                ) : (
                  <Button type="button" loading={pending} onClick={onTurnOn}>
                    <Power aria-hidden="true" />
                    {t("turnOn")}
                  </Button>
                )}
                <span className="grow" />
                {row.active ? (
                  <Button asChild>
                    <Link
                      href={editAchievementHref(row.categoryId ?? fallbackCategoryId, row.id)}
                      onClick={onClose}
                    >
                      {t("edit")}
                    </Link>
                  </Button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function RuleList({
  row,
  words,
  t,
}: {
  row: AchievementRow;
  words: ReturnType<typeof useRuleWords>;
  t: ReturnType<typeof useTranslations<"achievements.sheet">>;
}) {
  const conditions = parseCriteria(row.criteria);
  if (conditions.length === 0) return <p className="text-muted-foreground text-sm">{t("noRule")}</p>;
  if (conditions.length === 1) return <p className="text-sm">{words(conditions[0]!)}.</p>;
  return (
    <>
      <p className="text-sm">{t("allOf")}</p>
      <ul className="list-disc space-y-0.5 pl-5 text-sm">
        {conditions.map((condition, index) => (
          <li key={index}>{words(condition)}</li>
        ))}
      </ul>
    </>
  );
}
