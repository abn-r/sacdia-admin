import { z } from "zod";

export const honorCategoryFormSchema = z.object({
  name: z.string().trim().min(1, "required:name").max(100),
  description: z.string().trim().optional(),
});

export type HonorCategoryFormValues = z.infer<typeof honorCategoryFormSchema>;
