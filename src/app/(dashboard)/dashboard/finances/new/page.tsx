import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TransactionModal } from "@/components/finances/transaction-modal";
import FinancesPage from "../page";

type Search = { club?: string | string[]; section?: string | string[] };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("finances.form");
  return { title: t("titleNew") };
}

/** Direct load of /finances/new: the list renders underneath, the form opens as the same modal. */
export default async function NewTransactionPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  return (
    <>
      <FinancesPage searchParams={Promise.resolve(search)} />
      <TransactionModal searchParams={search} dismissHref="/dashboard/finances" />
    </>
  );
}
