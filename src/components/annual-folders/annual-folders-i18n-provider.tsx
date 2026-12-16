import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { pickMessages } from "@/lib/i18n/client-messages";

const ANNUAL_FOLDERS_CLIENT_NAMESPACES = [
  "shared",
  "annual_folders",
  "evaluation",
  "clubs",
  "scoring_categories",
  // Review queue kit (age, finding, sort) used by the evidence folder queue.
  "queues",
  // Section logos column (ClubSectionsLogos) of the evidence folder queue.
  "finances.overview.list",
] as const;

interface AnnualFoldersI18nProviderProps {
  children: ReactNode;
}

export async function AnnualFoldersI18nProvider({
  children,
}: AnnualFoldersI18nProviderProps) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);

  return (
    <NextIntlClientProvider
      locale={locale}
      messages={pickMessages(messages, ANNUAL_FOLDERS_CLIENT_NAMESPACES)}
    >
      {children}
    </NextIntlClientProvider>
  );
}
