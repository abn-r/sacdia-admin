import { evaluateAccess, type AccessSubject } from "@/lib/auth/screen-catalog";

import { getNavItemAccess } from "./sidebar-item-access";
import type { NavGroup, NavMainItem, NavSubItem } from "./sidebar-items";

/**
 * Sidebar visibility uses the same subject and evaluator as page gates
 * (`canAccessDashboardPath`) and in-page verbs (`canCapability`).
 */
export type SidebarAccessChecker = AccessSubject & {
  /**
   * Pastor-only user: only the pastor's own queues are shown — investiture
   * authorizations (decision 2026-10-08), counselor credential review
   * (D7, 2026-11-10) and club section enrollment validation — plus the clubs
   * of their districts (2026-12-04) and Inicio, which lists those queues
   * (2026-12-09).
   */
  pastorOnly?: boolean;
};

const PASTOR_SIDEBAR_ITEM_IDS: ReadonlySet<string> = new Set([
  "home",
  "investiture-requests",
  "service-credentials-review",
  "club-enrollments-review",
  "clubs",
  "activities",
]);

function isItemAllowed(
  item: { id: string },
  checker: SidebarAccessChecker,
): boolean {
  if (checker.isSuperAdmin) {
    return true;
  }

  if (checker.pastorOnly && !PASTOR_SIDEBAR_ITEM_IDS.has(item.id)) {
    return false;
  }

  const access = getNavItemAccess(item);
  // Unmapped leaves stay hidden. Matches route fail-closed in canAccessDashboardPath.
  if (!access) {
    return false;
  }

  return evaluateAccess(checker, access);
}

function filterSubItems(
  subItems: NavSubItem[],
  checker: SidebarAccessChecker,
): NavSubItem[] {
  const filtered: NavSubItem[] = [];

  for (const sub of subItems) {
    if (sub.subItems?.length) {
      const children = filterSubItems(sub.subItems, checker);
      if (children.length > 0) {
        filtered.push({ ...sub, subItems: children });
      }
      continue;
    }

    if (!sub.url) {
      continue;
    }

    if (isItemAllowed(sub, checker)) {
      filtered.push(sub);
    }
  }

  return filtered;
}

function filterMainItem(
  item: NavMainItem,
  checker: SidebarAccessChecker,
): NavMainItem | null {
  if ("subItems" in item && item.subItems) {
    const subItems = filterSubItems(item.subItems, checker);
    if (subItems.length === 0) {
      return null;
    }
    return { ...item, subItems };
  }

  if (!item.url || !isItemAllowed(item, checker)) {
    return null;
  }

  return item;
}

export function filterSidebarItems(
  groups: NavGroup[],
  checker: SidebarAccessChecker,
): NavGroup[] {
  return groups
    .map((group) => {
      const items = group.items
        .map((item) => filterMainItem(item, checker))
        .filter((item): item is NavMainItem => item !== null);

      if (items.length === 0) {
        return null;
      }

      return { ...group, items };
    })
    .filter((group): group is NavGroup => group !== null);
}
