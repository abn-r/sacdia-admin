"use client";

import { Inbox, Search } from "lucide-react";
import type { ReactNode } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

import { useStatusT, type CatalogWords } from "./catalog-i18n";
import type { CatalogStatus } from "./catalog-status-tabs";

export type CatalogEmptyProps = {
  status: CatalogStatus;
  words: CatalogWords;
  /** The search text when it is what emptied the list. */
  query?: string | undefined;
  /** Filters other than the search emptied the list. */
  filtered?: boolean | undefined;
  onClearSearch?: (() => void) | undefined;
  /** «Nueva <entidad>» button, only when the user can create. */
  create?: ReactNode;
  icon?: ReactNode;
};

/**
 * Empty list: no records yet (with the create button when allowed), no
 * inactive records, or nothing matches the search.
 */
export function CatalogEmpty({ status, words, query, filtered, onClearSearch, create, icon }: CatalogEmptyProps) {
  const t = useStatusT();
  if (query || filtered) {
    return (
      <EmptyState variant="no-results" icon={Search} title={query ? t("noResultsTitle", { q: query }) : t("noResultsFilters")}>
        {onClearSearch ? (
          <Button type="button" variant="outline" onClick={onClearSearch}>
            {t("clearSearch")}
          </Button>
        ) : null}
      </EmptyState>
    );
  }
  if (status === "inactive") {
    return <EmptyState icon={icon ?? Inbox} title={t("emptyInactiveTitle", { many: words.many, gender: words.gender })} />;
  }
  return (
    <EmptyState
      icon={icon ?? Inbox}
      title={t("emptyActiveTitle", { many: words.many })}
      description={create ? t("emptyActiveHint", { gender: words.gender }) : undefined}
    >
      {create}
    </EmptyState>
  );
}
