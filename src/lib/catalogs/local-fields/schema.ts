import { z } from "zod";

import { churchTranslationSchema } from "@/lib/catalogs/churches/schema";

export const localFieldFormSchema = z.object({
  name: z.string().trim().min(1, "required:name").max(50),
  abbreviation: z.string().trim().min(1, "required:abbreviation").max(8),
  union_id: z.number({ error: "select:union" }).int().positive("select:union"),
  // The API requires a zone for an active local field (investiture windows
  // and other dates run in it). The form always sends one, so a row that was
  // inactive without a zone gets it on the first save.
  timezone: z.string().trim().min(1, "select:timezone").max(64),
  translations: z.array(churchTranslationSchema).default([]),
});

export type LocalFieldFormValues = z.infer<typeof localFieldFormSchema>;
