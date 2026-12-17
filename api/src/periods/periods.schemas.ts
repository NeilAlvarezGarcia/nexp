import { z } from 'zod';

const name = z.string().trim().min(1).max(60);
const budget = z.number().int().min(0).max(1_000_000_000_000);

export const openPeriodSchema = z.object({ name, budget });
export type OpenPeriod = z.infer<typeof openPeriodSchema>;

export const updatePeriodSchema = z
  .object({ name, budget })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type UpdatePeriod = z.infer<typeof updatePeriodSchema>;
