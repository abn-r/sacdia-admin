"use client";

import { useTranslations } from "next-intl";

import {
  conditionWords,
  type RuleCondition,
  type RuleTranslate,
} from "@/lib/achievements/rules";

interface LooseTranslator {
  (key: string, values?: Record<string, string | number>): string;
  has(key: string): boolean;
}

/** `conditionWords` bound to the active locale (`achievements.rule.*`). */
export function useRuleWords(): (condition: RuleCondition) => string {
  const t = useTranslations("achievements.rule") as unknown as LooseTranslator;
  const translate: RuleTranslate = (key, values) => t(key, values);
  return (condition) => conditionWords(condition, translate, (key) => t.has(key));
}
