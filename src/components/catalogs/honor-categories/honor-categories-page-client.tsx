"use client";

import * as React from "react";

import { useTranslations } from "next-intl";

import { getHonorCategoryColumns } from "@/components/catalogs/honor-categories/honor-categories-columns";
import { HonorCategoryFormDialog } from "@/components/catalogs/honor-categories/honor-category-form-dialog";
import { ClientCatalogPage } from "@/components/catalogs/shared/client-catalog-page";
import { useClientCatalog } from "@/components/catalogs/shared/use-client-catalog";
import { deleteHonorCategoryAction, reactivateHonorCategoryAction } from "@/lib/catalogs/honor-categories/actions";
import type { AdminHonorCategoryRow } from "@/lib/catalogs/honor-categories/types";

type HonorCategoriesPageClientProps = {
  categories: AdminHonorCategoryRow[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const SORTING = [{ id: "name", desc: false }];
const nameOf = (row: AdminHonorCategoryRow) => row.name;
const idOf = (row: AdminHonorCategoryRow) => row.honor_category_id;
const honorsOf = (row: AdminHonorCategoryRow) =>
  `/dashboard/catalogs/honors?category_id=${row.honor_category_id}`;

export function HonorCategoriesPageClient({ categories, canCreate, canEdit, canDelete }: HonorCategoriesPageClientProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");
  const tHonor = useTranslations("catalogs.honorCategories");

  const labels = React.useMemo(
    () => ({
      name: tFields("name"),
      description: tFields("description"),
      honorsCount: tHonor("colHonorsCount"),
    }),
    [tFields, tHonor],
  );
  const kids = React.useMemo(() => ({ slug: "honors", href: honorsOf }), []);
  const columns = React.useCallback(
    (statusColumns: Parameters<typeof getHonorCategoryColumns>[0]["statusColumns"]) =>
      getHonorCategoryColumns({ labels, statusColumns }),
    [labels],
  );

  const catalog = useClientCatalog<AdminHonorCategoryRow>({
    slug: "honor-categories",
    data: categories,
    canEdit,
    canDelete,
    nameOf,
    idOf,
    deactivate: deleteHonorCategoryAction,
    reactivate: reactivateHonorCategoryAction,
    kids,
    columns,
    sorting: SORTING,
  });

  return (
    <ClientCatalogPage
      slug="honor-categories"
      title={t("entities.honor-categories.title")}
      table={catalog.table}
      data={categories}
      isActive={catalog.isActive}
      canCreate={canCreate}
      canDeactivate={canDelete}
      onCreate={catalog.openCreate}
      onRowOpen={canEdit ? catalog.openEdit : undefined}
    >
      <HonorCategoryFormDialog
        open={catalog.form.open}
        onOpenChange={catalog.form.setOpen}
        mode={catalog.form.mode}
        category={catalog.form.selected}
      />
      {catalog.flow.dialogs}
    </ClientCatalogPage>
  );
}
