import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RouteFormModal } from "@/components/shared/form-modal";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { requireAdminUser } from "@/lib/auth/session";
import { loadProductFormData } from "@/lib/materials/catalog-form-data";
import { MATERIALS_CATALOG_HREF } from "@/lib/materials/routes";
import { ProductForm } from "../_components/product-form";
import CatalogPage from "../page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.materials.form.product");
  return { title: t("createTitle") };
}

/** Direct load of /catalog/new: the catalog renders underneath, the form opens as the same modal. */
export default async function NewProductPage() {
  const user = await requireAdminUser();
  const data = await loadProductFormData(user);
  const t = await getTranslations("ops.materials.form.product");

  // No right to create is said as such; a 404 would read as a broken link.
  if (!data) {
    return (
      <>
        <CatalogPage searchParams={Promise.resolve({})} />
        <FormModalForbidden
          dismissHref={MATERIALS_CATALOG_HREF}
          title={t("createTitle")}
          description={t("createDescription")}
        />
      </>
    );
  }

  return (
    <>
      <CatalogPage searchParams={Promise.resolve({})} />
      <RouteFormModal dismissHref={MATERIALS_CATALOG_HREF} title={t("createTitle")} description={t("createDescription")}>
        <ProductForm
          categories={data.categories}
          localFields={data.localFields}
          actorLocalFieldId={data.actorLocalFieldId}
        />
      </RouteFormModal>
    </>
  );
}
