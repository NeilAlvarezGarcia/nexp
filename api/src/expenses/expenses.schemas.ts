import { z } from 'zod';

export const createExpenseSchema = z.object({
  subcategoryId: z.number().int().positive(),
  title: z.string().trim().min(1).max(120),
  amount: z.number().int().positive().max(1_000_000_000_000),
});
export type CreateExpense = z.infer<typeof createExpenseSchema>;

export const listExpensesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  /** Cursor: return expenses older than this id. */
  before: z.coerce.number().int().positive().optional(),
});
export type ListExpenses = z.infer<typeof listExpensesSchema>;
