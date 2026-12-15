import { notFound } from "next/navigation";

import { ApiError } from "@/lib/api/client";
import { getCertificationById, listCertifications } from "@/lib/api/certifications";
import { normalizeCertificationListPage } from "@/lib/certifications/list";
import { normalizeCertificationProgram, type CertificationProgram } from "@/lib/certifications/program";

export function parseCertificationId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return id;
}

/**
 * The certification (published version, B3) and whether the list has more than
 * one active certification (then the pages show the «Certificaciones» crumb).
 * A missing or hidden certification is a 404.
 */
export async function loadCertification(
  certificationId: number,
): Promise<{ program: CertificationProgram; many: boolean }> {
  const [detail, list] = await Promise.allSettled([
    getCertificationById(certificationId),
    listCertifications({ limit: 100 }),
  ]);

  if (detail.status === "rejected") {
    const error = detail.reason;
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }
  const program = normalizeCertificationProgram(detail.value);
  if (!program) notFound();

  const many =
    list.status === "fulfilled" &&
    normalizeCertificationListPage(list.value).items.filter((item) => item.active).length > 1;

  return { program: { ...program, certification_id: program.certification_id || certificationId }, many };
}
