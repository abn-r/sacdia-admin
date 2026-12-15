"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type { NotificationDest } from "@/lib/api/notifications";
import { destShort } from "@/lib/notifications/display";

export type DestText = {
  /** «Por territorio y rol». */
  kind: string;
  /** «Consejeros», «Todas las personas», the person's name. */
  title: string;
  /** Territory node or person name. */
  place: string;
  /** One line for the list: «Directivas · Campo Valle Alto». */
  short: string;
};

/** Words of a destination (mockup `core.js` `destText`). */
export function useDestText() {
  const t = useTranslations("notifications.dest");

  return useCallback(
    (dest: NotificationDest): DestText => {
      const kind = t(`kind.${dest.kind}`);
      const words = destShort(dest);
      switch (words.form) {
        case "person":
          return { kind, title: words.name, place: words.name, short: words.name };
        case "allSystem":
          return { kind, title: t("allSystem"), place: t("system"), short: t("allSystem") };
        case "allIn": {
          const title = t("allIn", { name: words.name });
          return { kind, title, place: words.name, short: title };
        }
        case "territory": {
          const audience = t(`audienceShort.${words.audience}`);
          const title = words.clubType ? t("audienceOfType", { audience, clubType: words.clubType }) : audience;
          return { kind, title, place: words.name, short: t("territoryShort", { who: title, name: words.name }) };
        }
        default:
          return {
            kind,
            title: t("clubSectionWho"),
            place: words.name,
            short: t("territoryShort", { who: t("clubSectionWho"), name: words.name }),
          };
      }
    },
    [t],
  );
}
