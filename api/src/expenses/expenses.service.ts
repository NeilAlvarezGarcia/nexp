import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, desc, eq, lt, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isForeignKeyViolation } from '../db/errors.js';
import { categories, expenses, periods, subcategories } from '../db/schema.js';
import {
  PeriodsService,
  type PeriodResponse,
} from '../periods/periods.service.js';
import type { CreateExpense, ListExpenses } from './expenses.schemas.js';

export type ExpenseResponse = {
  id: number;
  periodId: number;
  title: string;
  amount: number;
  createdAt: Date;
  subcategory: { id: number; name: string };
  category: { id: number; name: string };
};

type Spent = { id: number; name: string; spent: number };

const RECENT = 5;
const CLOSED = 'This period is closed. Reopen it to change its expenses.';

const expenseFields = {
  id: expenses.id,
  periodId: expenses.periodId,
  title: expenses.title,
  amount: expenses.amount,
  createdAt: expenses.createdAt,
  subcategoryId: subcategories.id,
  subcategoryName: subcategories.name,
  categoryId: categories.id,
  categoryName: categories.name,
};

const spent = sql<number>`coalesce(sum(${expenses.amount}), 0)`.mapWith(Number);

@Injectable()
export class ExpensesService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly periods: PeriodsService,
  ) {}

  private async select(
    where: ReturnType<typeof and>,
    limit: number,
  ): Promise<ExpenseResponse[]> {
    const rows = await this.db
      .select(expenseFields)
      .from(expenses)
      .innerJoin(subcategories, eq(subcategories.id, expenses.subcategoryId))
      .innerJoin(categories, eq(categories.id, subcategories.categoryId))
      .where(where)
      .orderBy(desc(expenses.id))
      .limit(limit);
    return rows.map((row) => ({
      id: row.id,
      periodId: row.periodId,
      title: row.title,
      amount: row.amount,
      createdAt: row.createdAt,
      subcategory: { id: row.subcategoryId, name: row.subcategoryName },
      category: { id: row.categoryId, name: row.categoryName },
    }));
  }

  /** The period with what was spent in each category (all of them, 0 included). */
  async summary(
    userId: string,
    periodId: number,
  ): Promise<{ period: PeriodResponse; categories: Spent[] }> {
    const period = await this.periods.findOne(userId, periodId);
    const rows = await this.db
      .select({ id: categories.id, name: categories.name, spent })
      .from(categories)
      .leftJoin(subcategories, eq(subcategories.categoryId, categories.id))
      .leftJoin(
        expenses,
        and(
          eq(expenses.subcategoryId, subcategories.id),
          eq(expenses.periodId, periodId),
        ),
      )
      .where(eq(categories.userId, userId))
      .groupBy(categories.id)
      .orderBy(asc(categories.name));
    return { period, categories: rows };
  }

  /** One category in a period: its subcategories and its latest expenses. */
  async categoryDetail(
    userId: string,
    periodId: number,
    categoryId: number,
  ): Promise<{
    period: PeriodResponse;
    category: Spent;
    subcategories: Spent[];
    recentExpenses: ExpenseResponse[];
    expenseCount: number;
  }> {
    const period = await this.periods.findOne(userId, periodId);
    const [category] = await this.db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)));
    if (!category) throw new NotFoundException('Category not found');

    const subcategoryRows = await this.db
      .select({ id: subcategories.id, name: subcategories.name, spent })
      .from(subcategories)
      .leftJoin(
        expenses,
        and(
          eq(expenses.subcategoryId, subcategories.id),
          eq(expenses.periodId, periodId),
        ),
      )
      .where(eq(subcategories.categoryId, categoryId))
      .groupBy(subcategories.id)
      .orderBy(asc(subcategories.name));

    const inCategory = and(
      eq(expenses.periodId, periodId),
      eq(subcategories.categoryId, categoryId),
    );
    const [{ expenseCount }] = await this.db
      .select({ expenseCount: count() })
      .from(expenses)
      .innerJoin(subcategories, eq(subcategories.id, expenses.subcategoryId))
      .where(inCategory);

    return {
      period,
      category: {
        ...category,
        spent: subcategoryRows.reduce((sum, row) => sum + row.spent, 0),
      },
      subcategories: subcategoryRows,
      recentExpenses: await this.select(inCategory, RECENT),
      expenseCount,
    };
  }

  /** Newest first. `nextCursor` goes back in as `before` for the next page. */
  async list(
    userId: string,
    periodId: number,
    { limit, before }: ListExpenses,
  ): Promise<{ items: ExpenseResponse[]; nextCursor: number | null }> {
    await this.periods.findOne(userId, periodId);
    const rows = await this.select(
      and(
        eq(expenses.periodId, periodId),
        before ? lt(expenses.id, before) : undefined,
      ),
      limit + 1,
    );
    const items = rows.slice(0, limit);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async create(
    userId: string,
    periodId: number,
    input: CreateExpense,
  ): Promise<ExpenseResponse> {
    const period = await this.periods.findOne(userId, periodId);
    if (period.status !== 'open') throw new ConflictException(CLOSED);
    // The subcategory must be this user's too, not just exist.
    const [subcategory] = await this.db
      .select({ id: subcategories.id })
      .from(subcategories)
      .innerJoin(categories, eq(categories.id, subcategories.categoryId))
      .where(
        and(
          eq(subcategories.id, input.subcategoryId),
          eq(categories.userId, userId),
        ),
      );
    if (!subcategory) throw new NotFoundException('Subcategory not found');
    let id: number;
    try {
      [{ id }] = await this.db
        .insert(expenses)
        .values({ periodId, ...input })
        .returning({ id: expenses.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new NotFoundException('Subcategory not found');
      }
      throw error;
    }
    const [expense] = await this.select(eq(expenses.id, id), 1);
    return expense;
  }

  async remove(userId: string, id: number): Promise<void> {
    const [expense] = await this.db
      .select({ status: periods.status })
      .from(expenses)
      .innerJoin(periods, eq(periods.id, expenses.periodId))
      .where(and(eq(expenses.id, id), eq(periods.userId, userId)));
    if (!expense) throw new NotFoundException('Expense not found');
    if (expense.status !== 'open') throw new ConflictException(CLOSED);
    await this.db.delete(expenses).where(eq(expenses.id, id));
  }
}
