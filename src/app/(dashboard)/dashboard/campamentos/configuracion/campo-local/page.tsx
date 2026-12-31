import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  CamporeeScopeConfigPage,
} from "@/components/campamentos/camporee-scope-config-page";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("campamentos.pages.configLocalField");
  return { title: t("title") };
}

export default async function CampamentosLocalFieldConfigPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <CamporeeScopeConfigPage scope="local_field" searchParams={searchParams} />
  );
}
