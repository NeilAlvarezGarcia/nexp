import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import { expenses, periods } from '../db/schema.js';
import type { OpenPeriod, UpdatePeriod } from './periods.schemas.js';

export type PeriodResponse = {
  id: number;
  name: string;
  budget: number;
  status: 'open' | 'closed';
  openedAt: Date;
  closedAt: Date | null;
  /** Sum of the period's expenses. */
  spent: number;
};

const periodFields = {
  id: periods.id,
  name: periods.name,
  budget: periods.budget,
  status: periods.status,
  openedAt: periods.openedAt,
  closedAt: periods.closedAt,
  spent: sql<number>`coalesce(sum(${expenses.amount}), 0)`.mapWith(Number),
};

const ANOTHER_OPEN = 'Another period is open. Close it first.';

@Injectable()
export class PeriodsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private select() {
    return this.db
      .select(periodFields)
      .from(periods)
      .leftJoin(expenses, eq(expenses.periodId, periods.id))
      .groupBy(periods.id);
  }

  list(): Promise<PeriodResponse[]> {
    return this.select().orderBy(desc(periods.id));
  }

  async findOne(id: number): Promise<PeriodResponse> {
    const [period] = await this.select().where(eq(periods.id, id));
    if (!period) throw new NotFoundException('Period not found');
    return period;
  }

  async open(input: OpenPeriod): Promise<PeriodResponse> {
    try {
      const [period] = await this.db.insert(periods).values(input).returning();
      return { ...period, spent: 0 };
    } catch (error) {
      // The partial unique index allows a single open period.
      if (isUniqueViolation(error)) throw new ConflictException(ANOTHER_OPEN);
      throw error;
    }
  }

  async update(id: number, changes: UpdatePeriod): Promise<PeriodResponse> {
    const [period] = await this.db
      .update(periods)
      .set(changes)
      .where(eq(periods.id, id))
      .returning({ id: periods.id });
    if (!period) throw new NotFoundException('Period not found');
    return this.findOne(id);
  }

  async close(id: number): Promise<PeriodResponse> {
    const [closed] = await this.db
      .update(periods)
      .set({ status: 'closed', closedAt: new Date() })
      .where(and(eq(periods.id, id), eq(periods.status, 'open')))
      .returning({ id: periods.id });
    const period = await this.findOne(id); // 404 when it doesn't exist
    if (!closed) throw new ConflictException('Period is already closed');
    return period;
  }

  async reopen(id: number): Promise<PeriodResponse> {
    let reopened: { id: number } | undefined;
    try {
      [reopened] = await this.db
        .update(periods)
        .set({ status: 'open', closedAt: null })
        .where(and(eq(periods.id, id), eq(periods.status, 'closed')))
        .returning({ id: periods.id });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(ANOTHER_OPEN);
      throw error;
    }
    const period = await this.findOne(id);
    if (!reopened) throw new ConflictException('Period is already open');
    return period;
  }
}
