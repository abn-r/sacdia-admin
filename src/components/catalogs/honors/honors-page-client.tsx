"use client";

import * as React from "react";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { HonorFormDialog } from "@/components/catalogs/honors/honor-form-dialog";
import { getHonorColumns } from "@/components/catalogs/honors/honors-columns";
import { useStatusT } from "@/components/catalogs/shared/catalog-i18n";
import { ClientCatalogPage } from "@/components/catalogs/shared/client-catalog-page";
import { useClientCatalog } from "@/components/catalogs/shared/use-client-catalog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { deleteHonorAction, reactivateHonorAction } from "@/lib/catalogs/honors/actions";
import type { AdminClubType } from "@/lib/catalogs/club-types/types";
import type { AdminHonorCategoryRow } from "@/lib/catalogs/honor-categories/types";
import type { AdminHonorRow } from "@/lib/catalogs/honors/types";

type HonorsPageClientProps = {
  honors: AdminHonorRow[];
  categories: AdminHonorCategoryRow[];
  clubTypes: AdminClubType[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const SORTING = [{ id: "name", desc: false }];
const VISIBILITY = { honors_category_id: false };
const nameOf = (row: AdminHonorRow) => row.name;
const idOf = (row: AdminHonorRow) => row.honor_id;

export function HonorsPageClient({
  honors,
  categories,
  clubTypes,
  canCreate,
  canEdit,
  canDelete,
}: HonorsPageClientProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const tHonorCat = useTranslations("catalogs.honorCategories");
  const statusT = useStatusT();
  const searchParams = useSearchParams();

  // «Ver especialidades» on a category arrives as ?category_id=.
  const initialCategory = searchParams?.get("category_id") ?? "";
  const initialFilters = React.useMemo(
    () =>
      initialCategory && categories.some((c) => String(c.honor_category_id) === initialCategory)
        ? [{ id: "honors_category_id", value: initialCategory }]
        : [],
    [categories, initialCategory],
  );

  const labels = React.useMemo(
    () => ({
      name: tFields("name"),
      category: tHonorCat("colCategory"),
      clubType: tFields("club_type"),
      skillLevel: tFields("skill_level"),
      formatSkillLevel: (level: number) => tFields("skill_level_format", { level: String(level) }),
    }),
    [tFields, tHonorCat],
  );
  const columns = React.useCallback(
    (statusColumns: Parameters<typeof getHonorColumns>[0]["statusColumns"]) =>
      getHonorColumns({ labels, statusColumns }),
    [labels],
  );

  const catalog = useClientCatalog<AdminHonorRow>({
    slug: "honors",
    data: honors,
    canEdit,
    canDelete,
    nameOf,
    idOf,
    deactivate: deleteHonorAction,
    reactivate: reactivateHonorAction,
    columns,
    sorting: SORTING,
    columnVisibility: VISIBILITY,
    initialFilters,
  });

  const categoryColumn = catalog.table.getColumn("honors_category_id");
  const categoryFilter = (categoryColumn?.getFilterValue() as string | undefined) ?? "all";
  const inScope = React.useCallback(
    (row: AdminHonorRow) => categoryFilter === "all" || String(row.honors_category_id) === categoryFilter,
    [categoryFilter],
  );

  return (
    <ClientCatalogPage
      slug="honors"
      title={t("entities.honors.title")}
      table={catalog.table}
      data={honors}
      isActive={catalog.isActive}
      inScope={inScope}
      canCreate={canCreate}
      canDeactivate={canDelete}
      onCreate={catalog.openCreate}
      onRowOpen={canEdit ? catalog.openEdit : undefined}
      toolbar={
        <Select
          value={categoryFilter}
          onValueChange={(value) => {
            categoryColumn?.setFilterValue(value);
            catalog.table.setPageIndex(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-56" aria-label={tHonorCat("colCategory")}>
            <SelectValue placeholder={tHonorCat("colCategory")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{statusT("categoryAll")}</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.honor_category_id} value={String(category.honor_category_id)}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      <HonorFormDialog
        open={catalog.form.open}
        onOpenChange={catalog.form.setOpen}
        mode={catalog.form.mode}
        honor={catalog.form.selected}
        categories={categories}
        clubTypes={clubTypes}
      />
      {catalog.flow.dialogs}
    </ClientCatalogPage>
  );
}
