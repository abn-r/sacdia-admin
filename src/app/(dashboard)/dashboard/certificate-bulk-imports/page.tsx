import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  CertificateBatchQueue,
  type CertificateClubTypeOption,
} from "@/components/certificate-bulk-imports/certificate-batch-queue";
import {
  isCertificateBulkImportTab,
  listCertificateBulkImports,
  type PaginatedCertificateBulkImports,
} from "@/lib/api/certificate-bulk-imports";
import { listClubTypes } from "@/lib/api/catalogs";
import { errorStateFromError } from "@/lib/api/error-state";
import { requireAdminUser } from "@/lib/auth/session";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { readParam, readPositiveNumberParam } from "@/lib/phase-e-catalogs/fetch-helpers";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("certificate_bulk_imports.page");
  return { title: t("title") };
}

/** Club types the member can belong to (the three with an official logo), best effort. */
async function loadClubTypeOptions(): Promise<CertificateClubTypeOption[]> {
  try {
    const types = await listClubTypes();
    return types
      .filter((type) => resolveClubTypeLogoSrc({ name: type.name }) !== null)
      .map((type) => ({ value: type.club_type_id, label: type.name }));
  } catch {
    return [];
  }
}

export default async function CertificateBulkImportsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminUser();
  const raw = await searchParams;

  const tabParam = readParam(raw, "tab");
  const tab = isCertificateBulkImportTab(tabParam) ? tabParam : "decide";
  const page = readPositiveNumberParam(raw, "page") ?? 1;
  const limit = Math.min(readPositiveNumberParam(raw, "limit") ?? 20, 100);
  const search = readParam(raw, "q")?.trim().slice(0, 100) || undefined;
  const localFieldId = readPositiveNumberParam(raw, "local_field_id");
  const clubTypeId = readPositiveNumberParam(raw, "club_type_id");

  let data: PaginatedCertificateBulkImports | null = null;
  let failure: ReturnType<typeof errorStateFromError> | null = null;
  const [result, clubTypes] = await Promise.all([
    listCertificateBulkImports({
      tab,
      page,
      limit,
      ...(search ? { search } : {}),
      ...(localFieldId ? { local_field_id: localFieldId } : {}),
      ...(clubTypeId ? { club_type_id: clubTypeId } : {}),
    }).then(
      (value) => ({ ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error }),
    ),
    loadClubTypeOptions(),
  ]);
  if (result.ok) data = result.value;
  else failure = errorStateFromError(result.error);

  return (
    <CertificateBatchQueue
      items={data?.items ?? []}
      meta={data?.meta ?? null}
      tab={tab}
      clubTypes={clubTypes}
      {...(failure ? { loadError: failure } : {})}
    />
  );
}
