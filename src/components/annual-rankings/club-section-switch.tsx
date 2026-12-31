"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { ClubTypeSegmented } from "@/components/annual-rankings/club-type-segmented";

/** Other sections (club types) of the same club: each one has its own progress. */
export function ClubSectionSwitch({
  sections,
  current,
}: {
  sections: { sectionId: number; label: string; href: string }[];
  current: number;
}) {
  const t = useTranslations("evaluation.progress.annual.club");
  const router = useRouter();
  if (sections.length < 2) return null;
  return (
    <ClubTypeSegmented
      label={t("sectionsSwitch")}
      options={sections.map((section) => ({ value: section.sectionId, label: section.label }))}
      value={current}
      onChange={(value) => {
        const target = sections.find((section) => section.sectionId === value);
        if (target) router.push(target.href);
      }}
    />
  );
}
