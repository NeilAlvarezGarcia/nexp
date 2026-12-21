import { HttpException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { userData } from '../db/schema.js';

export type SavedData = {
  /** 0 when nothing was ever saved. */
  version: number;
  data: unknown;
};

@Injectable()
export class SyncService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async load(userId: string): Promise<SavedData> {
    const [saved] = await this.db
      .select({ version: userData.version, data: userData.data })
      .from(userData)
      .where(eq(userData.userId, userId));
    return saved ?? { version: 0, data: null };
  }

  /**
   * Saves over `baseVersion` and nothing else: when another device saved in
   * between, it is a 409 and the caller merges again from what is there now.
   */
  async save(
    userId: string,
    baseVersion: number,
    data: unknown,
  ): Promise<{ version: number }> {
    const saved =
      baseVersion === 0
        ? await this.db
            .insert(userData)
            .values({ userId, data })
            .onConflictDoNothing()
            .returning({ version: userData.version })
        : await this.db
            .update(userData)
            .set({
              data,
              version: sql`${userData.version} + 1`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(userData.userId, userId),
                eq(userData.version, baseVersion),
              ),
            )
            .returning({ version: userData.version });
    if (!saved.length) {
      throw new HttpException(
        {
          statusCode: 409,
          message: 'Another device saved first',
          errorCode: 'version_conflict',
        },
        409,
      );
    }
    return saved[0];
  }
}
