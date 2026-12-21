import { z } from 'zod';

const rows = z.array(z.looseObject({ id: z.number() })).max(200_000);

/**
 * The app's data, as the app shapes it. Only what would break a device that
 * loads it is checked: the rest is the app's to read and merge.
 */
export const saveDataSchema = z.object({
  /** The version this was merged from. 0 when the account had nothing saved. */
  baseVersion: z.number().int().min(0),
  data: z.looseObject({
    periods: rows,
    categories: rows,
    subcategories: rows,
    expenses: rows,
  }),
});
export type SaveData = z.infer<typeof saveDataSchema>;
