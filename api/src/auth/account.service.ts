import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { categories, periods, userData } from '../db/schema.js';

@Injectable()
export class AccountService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * Deletes a user's rows and their Supabase Auth account, together or not at
   * all. The account is a row of `auth.users`, which this API's database role
   * may delete: Supabase's own tables (sessions, identities) follow it, so
   * every device is signed out. No service key is needed for it.
   */
  async delete(userId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Periods first: they take their expenses, which hold on to subcategories.
      await tx.delete(periods).where(eq(periods.userId, userId));
      await tx.delete(categories).where(eq(categories.userId, userId));
      await tx.delete(userData).where(eq(userData.userId, userId));
      await tx.execute(sql`delete from auth.users where id = ${userId}`);
    });
  }
}
