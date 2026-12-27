import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RouteFormModal } from "@/components/shared/form-modal";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { requireAdminUser } from "@/lib/auth/session";
import { loadCategoryFormData } from "@/lib/materials/catalog-form-data";
import { MATERIALS_CATALOG_HREF } from "@/lib/materials/routes";
import { CategoryForm } from "../../_components/category-form";
import CatalogPage from "../../page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.materials.form.category");
  return { title: t("createTitle") };
}

export default async function NewCategoryPage() {
  const user = await requireAdminUser();
  const data = await loadCategoryFormData(user);
  const t = await getTranslations("ops.materials.form.category");

  // No right to create is said as such; a 404 would read as a broken link.
  if (!data) {
    return (
      <>
        <CatalogPage searchParams={Promise.resolve({ tab: "categories" })} />
        <FormModalForbidden
          dismissHref={`${MATERIALS_CATALOG_HREF}?tab=categories`}
          title={t("createTitle")}
          description={t("createDescription")}
        />
      </>
    );
  }

  return (
    <>
      <CatalogPage searchParams={Promise.resolve({ tab: "categories" })} />
      <RouteFormModal
        dismissHref={`${MATERIALS_CATALOG_HREF}?tab=categories`}
        title={t("createTitle")}
        description={t("createDescription")}
      >
        <CategoryForm />
      </RouteFormModal>
    </>
  );
}
