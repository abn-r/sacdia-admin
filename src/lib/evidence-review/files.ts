import type { EvidenceFile } from "@/lib/api/evidence-review";

export function isImageFile(file: EvidenceFile): boolean {
  if (file.file_type.toLowerCase().startsWith("image")) return true;
  return /\.(jpe?g|png|webp|gif)(?:$|[?#])/i.test(file.file_url);
}

export function isPdfFile(file: EvidenceFile): boolean {
  if (file.file_type.toLowerCase().includes("pdf")) return true;
  return /\.pdf(?:$|[?#\s])/i.test(`${file.file_name} ${file.file_url}`);
}

/** A file of a review plus where it belongs, for the viewer's caption. */
export type ReviewFile = { file: EvidenceFile; caption: string };
