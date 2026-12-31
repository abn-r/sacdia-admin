"use client";

import * as React from "react";

import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import {
  ArrowRight,
  Bell,
  Building2,
  CalendarPlus,
  Clock,
  Loader2,
  Search,
  UserPlus,
  UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useAuth } from "@/lib/auth/auth-context";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import type { NavTranslator } from "@/lib/auth/screen-catalog/screen-title";
import { useScreenAccess } from "@/lib/auth/screen-catalog/use-screen-access";
import { usePermissions } from "@/lib/auth/use-permissions";
import { OPEN_SEARCH_EVENT } from "@/lib/search/open-search";
import type { RecordHits } from "@/lib/search/record-search";
import { RECORD_VALUE_PREFIX, scoreSearchItem } from "@/lib/search/score-item";
import { pushRecentPage, readRecentPages, type RecentPage } from "@/lib/search/recent-pages";
import { useRecordSearch } from "@/lib/search/use-record-search";
import {
  CATALOGS_INDEX_SECTIONS,
  CONFIGURATION_INDEX_SECTIONS,
} from "@/navigation/sidebar/index-pages";
import {
  resolveIndexSections,
  type ResolvedIndexSection,
} from "@/navigation/sidebar/index-pages-resolve";
import type { NavGroup, NavMainItem, NavSubItem } from "@/navigation/sidebar/sidebar-items";
import { useSidebarItems } from "@/navigation/sidebar/use-sidebar-items";

import { useSidebarInsights } from "./sidebar-insights-context";

type SearchItem = {
  id: string;
  group: string;
  label: string;
  url: string;
  icon?: NavMainItem["icon"];
  disabled?: boolean;
  newTab?: boolean;
  count?: number;
  /** Second line of a club or a person. */
  detail?: string | null;
  inactive?: boolean;
  /** Clubs and people: the API already matched them, and they never go to recents. */
  record?: boolean;
};

function getSubItemGroup(
  groupLabel: string | undefined,
  itemTitle: string,
  groupLabels: Set<string>,
  fallbackGroup: string,
) {
  return groupLabels.has(itemTitle) ? (groupLabel ?? fallbackGroup) : itemTitle;
}

function flattenSubItems(
  subItems: NavSubItem[],
  group: string,
  parentIcon?: NavMainItem["icon"],
  parentLabel?: string,
): SearchItem[] {
  return subItems.flatMap((sub) => {
    if (sub.subItems?.length) {
      return flattenSubItems(
        sub.subItems,
        group,
        sub.icon ?? parentIcon,
        sub.title,
      );
    }

    if (!sub.url) return [];

    return [
      {
        id: sub.id,
        group,
        label: parentLabel ? `${parentLabel} · ${sub.title}` : sub.title,
        url: sub.url,
        icon: sub.icon ?? parentIcon,
        disabled: sub.disabled,
        newTab: sub.newTab,
      },
    ];
  });
}

function buildSearchItems(groups: NavGroup[], fallbackGroup: string): SearchItem[] {
  const groupLabels = new Set(groups.flatMap((group) => (group.label ? [group.label] : [])));

  return groups.flatMap((group) =>
    group.items.flatMap((item) => {
      if (item.subItems) {
        return flattenSubItems(
          item.subItems,
          getSubItemGroup(group.label, item.title, groupLabels, fallbackGroup),
          item.icon,
        );
      }
      if (!item.url) return [];

      return [
        {
          id: item.id,
          group: group.label ?? fallbackGroup,
          label: item.title,
          url: item.url,
          icon: item.icon,
          disabled: item.disabled,
          newTab: item.newTab,
        },
      ];
    }),
  );
}

/**
 * Pages that left the sidebar for an index (catalogs, configuration) stay
 * searchable. Items already reachable from the sidebar tree are skipped.
 */
function buildIndexSearchItems(
  group: string,
  sections: ResolvedIndexSection[],
  seen: ReadonlySet<string>,
): SearchItem[] {
  return sections.flatMap((section) =>
    section.links
      .filter((link) => !seen.has(link.id))
      .map((link) => ({
        id: link.id,
        group,
        label: section.title === link.title ? link.title : `${section.title} · ${link.title}`,
        url: link.url,
        icon: link.icon,
      })),
  );
}

function getAvailableItems(items: SearchItem[]) {
  return items.filter(
    (item) => item.url && !item.disabled,
  );
}

function buildRecordItems(
  group: string,
  icon: SearchItem["icon"],
  results: RecordHits | undefined,
  more: { label: string; url: string },
): SearchItem[] {
  if (!results || results.hits.length === 0) return [];
  const items: SearchItem[] = results.hits.map((hit) => ({ ...hit, group, icon, record: true }));
  if (results.total > results.hits.length) {
    items.push({ id: "more", group, icon: ArrowRight, record: true, ...more });
  }
  return items;
}

function groupBy(items: SearchItem[]) {
  const groups = [...new Set(items.map((item) => item.group))];
  return groups.map((group) => ({
    group,
    items: items.filter((item) => item.group === group),
  }));
}

const QUICK_ACTIONS = [
  { id: "action-new-club", labelKey: "newClub", url: "/dashboard/clubs/new", icon: Building2 },
  { id: "action-new-user", labelKey: "newUser", url: "/dashboard/users/new", icon: UserPlus },
  {
    id: "action-new-notification",
    labelKey: "newNotification",
    url: "/dashboard/notifications/new",
    icon: Bell,
  },
  {
    id: "action-new-activity",
    labelKey: "newActivity",
    url: "/dashboard/clubs/activities/new",
    icon: CalendarPlus,
  },
] as const;

export function SearchDialog() {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [recents, setRecents] = React.useState<RecentPage[]>([]);
  const router = useRouter();
  const pathname = usePathname();
  const sidebarItems = useSidebarItems();
  const t = useTranslations("nav.commandPalette");
  const tShell = useTranslations("shared.shell.search");
  const tNav = useTranslations("nav");
  const { subject } = useScreenAccess();
  const { isPastorOnly } = usePermissions();
  const { user } = useAuth();
  const { counts } = useSidebarInsights();
  const general = tShell("general");

  const sidebarSearchItems = React.useMemo(
    () => getAvailableItems(buildSearchItems(sidebarItems, general)),
    [sidebarItems, general],
  );

  const searchItems = React.useMemo(() => {
    const base = buildSearchItems(sidebarItems, general);
    if (isPastorOnly) return base;
    const translator = tNav as unknown as NavTranslator;
    const canOpen = (link: { id: string }) => canViewScreen(subject, link.id);
    const seen = new Set(base.map((item) => item.id));
    return [
      ...base,
      ...buildIndexSearchItems(
        tNav("items.catalogs_root"),
        resolveIndexSections(CATALOGS_INDEX_SECTIONS, canOpen, translator),
        seen,
      ),
      ...buildIndexSearchItems(
        tNav("items.configuration"),
        resolveIndexSections(CONFIGURATION_INDEX_SECTIONS, canOpen, translator),
        seen,
      ),
    ];
  }, [sidebarItems, subject, isPastorOnly, tNav, general]);

  // Every page the user can open right now (sidebar + index pages).
  const accessiblePages = React.useMemo(() => getAvailableItems(searchItems), [searchItems]);

  const actionItems = React.useMemo<SearchItem[]>(
    () =>
      QUICK_ACTIONS.filter((action) => canAccessDashboardPath(user, action.url)).map((action) => ({
        id: action.id,
        group: tShell("actions"),
        label: tShell(action.labelKey),
        url: action.url,
        icon: action.icon,
      })),
    [user, tShell],
  );

  const recentItems = React.useMemo<SearchItem[]>(() => {
    const byUrl = new Map(accessiblePages.map((item) => [item.url, item]));
    return recents.flatMap((recent) => {
      const current = byUrl.get(recent.href);
      return current
        ? [{ ...current, id: `recent-${current.id}`, group: tShell("recent"), icon: current.icon ?? Clock }]
        : [];
    });
  }, [recents, accessiblePages, tShell]);

  const pendingItems = React.useMemo<SearchItem[]>(
    () =>
      sidebarSearchItems.flatMap((item) => {
        const count = counts[item.id] ?? 0;
        return count > 0
          ? [{ ...item, id: `pending-${item.id}`, group: tShell("pending"), count }]
          : [];
      }),
    [sidebarSearchItems, counts, tShell],
  );

  // Record visits to known pages so "Recientes" also covers navigation outside the dialog.
  React.useEffect(() => {
    const page = accessiblePages.find((item) => item.url === pathname && !item.newTab);
    if (page) pushRecentPage({ href: page.url, label: page.label });
  }, [pathname, accessiblePages]);

  // Same gates as the pages behind each result: a pastor or coordinator finds
  // clubs, never people, because they cannot open a profile.
  const canSearchClubs = canAccessDashboardPath(user, "/dashboard/clubs");
  const canSearchPeople =
    canAccessDashboardPath(user, "/dashboard/users") &&
    canCapability(subject, "users", "view_detail");
  const records = useRecordSearch(open ? query : "", {
    clubs: canSearchClubs,
    people: canSearchPeople,
  });
  const encodedTerm = encodeURIComponent(records.term);
  const recordItems = [
    ...buildRecordItems(tNav("items.clubs"), Building2, records.clubs, {
      label: tShell("allClubs", { count: records.clubs?.total ?? 0 }),
      url: `/dashboard/clubs?search=${encodedTerm}`,
    }),
    ...buildRecordItems(tShell("people"), UserRound, records.people, {
      label: tShell("allPeople", { count: records.people?.total ?? 0 }),
      url: `/dashboard/users?search=${encodedTerm}`,
    }),
  ];
  const searchScope = canSearchPeople ? "people" : canSearchClubs ? "clubs" : "pages";

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "j" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    const openFromEvent = () => setOpen(true);
    document.addEventListener("keydown", down);
    window.addEventListener(OPEN_SEARCH_EVENT, openFromEvent);
    return () => {
      document.removeEventListener("keydown", down);
      window.removeEventListener(OPEN_SEARCH_EVENT, openFromEvent);
    };
  }, []);

  React.useEffect(() => {
    if (open) setRecents(readRecentPages());
  }, [open]);

  const handleOpenChange = (value: boolean) => {
    setOpen(value);
    if (!value) setQuery("");
  };

  const handleSelect = (item: SearchItem) => {
    if (item.disabled) return;
    handleOpenChange(false);
    if (item.newTab) {
      window.open(item.url, "_blank", "noopener,noreferrer");
    } else {
      if (!item.record && !item.id.startsWith("action-")) pushRecentPage({ href: item.url, label: item.label });
      router.push(item.url);
    }
  };

  const renderGroups = (items: SearchItem[]) =>
    groupBy(items).map(({ group, items: groupItems }, index) => (
      <React.Fragment key={group}>
        {index > 0 && <CommandSeparator />}
        <CommandGroup heading={group}>
          {groupItems.map((item) => (
            <CommandItem
              disabled={item.disabled}
              key={`${group}-${item.id}`}
              value={
                item.record ? `${RECORD_VALUE_PREFIX}${group}-${item.id}` : `${item.group} ${item.label}`
              }
              keywords={[item.label]}
              onSelect={() => handleSelect(item)}
            >
              <span className="flex min-w-0 flex-1 items-center gap-2">
                {item.icon && <item.icon />}
                <span className="min-w-0">
                  <span className="block truncate">{item.label}</span>
                  {item.detail ? (
                    <span className="block truncate text-xs text-muted-foreground">{item.detail}</span>
                  ) : null}
                </span>
              </span>
              {item.inactive ? (
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {tShell("inactive")}
                </span>
              ) : null}
              {item.count ? (
                <span className="ml-auto shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                  {item.count}
                </span>
              ) : null}
            </CommandItem>
          ))}
        </CommandGroup>
      </React.Fragment>
    ));

  // With no recents and nothing pending, the empty view falls back to the menu pages so it is never bare.
  const visibleItems = query
    ? [...searchItems, ...actionItems, ...recordItems]
    : recentItems.length + pendingItems.length > 0
      ? [...recentItems, ...pendingItems, ...actionItems]
      : [...actionItems, ...sidebarSearchItems];

  return (
    <>
      <Button
        onClick={() => handleOpenChange(true)}
        variant="link"
        aria-label={t("searchAriaLabel", { shortcut: "⌘J" })}
        className="px-0! font-normal text-muted-foreground hover:no-underline"
      >
        <Search data-icon="inline-start" />
        {tShell("trigger")}
        <kbd className="hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-medium text-2xs [@media(pointer:fine)]:inline-flex">
          <span className="text-xs">⌘</span>J
        </kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={t("title")}
        description={t("description")}
      >
        {open ? (
          <Command filter={scoreSearchItem}>
            <CommandInput
              placeholder={tShell(`placeholder.${searchScope}`)}
              value={query}
              onValueChange={setQuery}
            />
            <CommandList>
              {records.searching || records.failed ? null : (
                <CommandEmpty>{tShell(`empty.${searchScope}`)}</CommandEmpty>
              )}
              {renderGroups(visibleItems)}
            </CommandList>
            <div role="status" className="text-xs text-muted-foreground">
              {records.searching ? (
                <p className="flex items-center gap-2 px-3 py-2">
                  <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                  {tShell("searching")}
                </p>
              ) : records.failed ? (
                <p className="px-3 py-2">{tShell("searchFailed")}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-4 border-t px-3 py-2 text-xs text-muted-foreground">
              <span>{tShell("hintMove")}</span>
              <span>{tShell("hintOpen")}</span>
              <span>{tShell("hintClose")}</span>
            </div>
          </Command>
        ) : null}
      </CommandDialog>
    </>
  );
}
