import type { NavGroup, NavMainItem } from "./sidebar-items";

/**
 * Whoever only verifies consent forms (coordinators) lands on a page called
 * «Fichas por verificar»: the menu entry carries the same name.
 */
export function withVerifyOnlyMembership(groups: NavGroup[], verifyOnly: boolean): NavGroup[] {
  if (!verifyOnly) return groups;
  return groups.map((group) => ({
    ...group,
    items: group.items.map((item) => {
      if (!("subItems" in item) || !item.subItems) return item;
      return {
        ...item,
        subItems: item.subItems.map((sub) =>
          sub.id === "requests-membership"
            ? { ...sub, labelKey: "sidebar.requests_consent_verify" }
            : sub,
        ),
      } as NavMainItem;
    }),
  }));
}
