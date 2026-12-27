import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  CamporeeScopeConfigPage,
} from "@/components/campamentos/camporee-scope-config-page";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("campamentos.pages.configUnion");
  return { title: t("title") };
}

export default async function CampamentosUnionConfigPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <CamporeeScopeConfigPage scope="union" searchParams={searchParams} />
  );
}
