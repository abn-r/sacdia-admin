"use client";

import { useState } from "react";
import { Lock, MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDetailAction } from "@/components/clubs/detail/use-detail-action";
import { isMasterGuidesClubType } from "@/lib/clubs/club-type";
import { toggleClubSectionActiveAction } from "@/lib/clubs/detail-actions";
import { uniqueMemberCount } from "@/lib/clubs/detail-members";
import { isClubSectionActive, type SectionMembersGroup } from "@/lib/clubs/types";
import { useToastError } from "@/lib/feedback/toast-retry";

/**
 * Row actions of a club section. An enabled section has a menu with
 * "Deshabilitar sección…" (asks first); a disabled one shows "Habilitar".
 * Master Guides can never be disabled, so its menu says so instead.
 */
export function SectionToggle({
  clubId,
  group,
  nextYear,
}: {
  clubId: number;
  group: SectionMembersGroup;
  nextYear: string | null;
}) {
  const t = useTranslations("people.clubDetail.sections");
  const tGeneral = useTranslations("people.clubDetail.general");
  const tSections = useTranslations("clubs.detail.sections");
  const run = useDetailAction();
  const toastError = useToastError();
  const [disableOpen, setDisableOpen] = useState(false);
  const [enabling, setEnabling] = useState(false);

  const active = isClubSectionActive(group);
  const locked =
    active && isMasterGuidesClubType({ name: group.clubTypeName, slug: group.clubTypeSlug });

  async function setActive(next: boolean) {
    const form = new FormData();
    form.set("active", String(next));
    await run(() => toggleClubSectionActiveAction(clubId, group.sectionId, {}, form));
  }

  async function enable() {
    setEnabling(true);
    try {
      await setActive(true);
    } catch (error) {
      toastError({
        title: t("enableFailed"),
        description: error instanceof Error ? error.message : undefined,
        onRetry: () => void enable(),
      });
    } finally {
      setEnabling(false);
    }
  }

  if (!active) {
    return (
      <Button variant="outline" size="xs" loading={enabling} onClick={() => void enable()}>
        {tGeneral("enableShort")}
      </Button>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={tGeneral("sectionActions", { section: group.sectionName })}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {locked ? (
            <DropdownMenuItem disabled>
              <Lock aria-hidden="true" />
              {tSections("masterGuidesLockedHint")}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem variant="destructive" onSelect={() => setDisableOpen(true)}>
              {t("disable")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {locked ? null : (
        <ConfirmDialog
          open={disableOpen}
          onOpenChange={setDisableOpen}
          tone="destructive"
          title={t("disableTitle", { section: group.sectionName })}
          description={t("disableDescription", {
            count: uniqueMemberCount(group.members),
            year: nextYear ?? t("yearFallback"),
          })}
          confirmLabel={t("disableConfirm")}
          onConfirm={() => setActive(false)}
        />
      )}
    </>
  );
}
