"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { useStatusT } from "./catalog-i18n";

export type CatalogStatus = "active" | "inactive";

export type CatalogStatusTabsProps = {
  value: CatalogStatus;
  onValueChange: (value: CatalogStatus) => void;
  activeCount: number;
  inactiveCount: number;
};

/**
 * «Activos N» / «Inactivos N»: the one status switch of every catalog list.
 * Both tabs always show their number; the numbers are scoped to whatever
 * parent filter the list already has.
 */
export function CatalogStatusTabs({ value, onValueChange, activeCount, inactiveCount }: CatalogStatusTabsProps) {
  const t = useStatusT();
  const format = (count: number) => count.toLocaleString("es-MX");
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next === "inactive" ? "inactive" : "active")}>
      <TabsList aria-label={t("tabsLabel")} className="max-md:h-12">
        <TabsTrigger value="active" className="max-md:min-h-11 max-md:px-4">
          {t("tabActive")}
          <span data-count className="text-xs font-normal text-muted-foreground tabular-nums">
            {format(activeCount)}
          </span>
        </TabsTrigger>
        <TabsTrigger value="inactive" className="max-md:min-h-11 max-md:px-4">
          {t("tabInactive")}
          <span data-count className="text-xs font-normal text-muted-foreground tabular-nums">
            {format(inactiveCount)}
          </span>
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
