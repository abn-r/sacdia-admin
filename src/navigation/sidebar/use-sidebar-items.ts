"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";

import { useScreenAccess } from "@/lib/auth/screen-catalog/use-screen-access";
import { usePermissions } from "@/lib/auth/use-permissions";

import type { NavTranslator } from "@/lib/auth/screen-catalog/screen-title";

import { filterSidebarItems } from "./filter-sidebar";
import { localizeSidebarItems } from "./sidebar-i18n";
import { sidebarItems, type NavGroup } from "./sidebar-items";
import { withVerifyOnlyMembership } from "./verify-only-membership";

export function useSidebarItems(): NavGroup[] {
  const tNav = useTranslations("nav") as unknown as NavTranslator;
  const { subject, canCapability } = useScreenAccess();
  const { isPastorOnly } = usePermissions();

  return useMemo(
    () =>
      localizeSidebarItems(
        withVerifyOnlyMembership(
          filterSidebarItems(sidebarItems, { ...subject, pastorOnly: isPastorOnly }),
          !canCapability("requests-membership", "approve"),
        ),
        tNav,
      ),
    [subject, canCapability, isPastorOnly, tNav],
  );
}
