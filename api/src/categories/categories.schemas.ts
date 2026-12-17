import { z } from 'zod';

/** Categories and subcategories take the same body. */
export const nameSchema = z.object({ name: z.string().trim().min(1).max(60) });
export type NameBody = z.infer<typeof nameSchema>;
