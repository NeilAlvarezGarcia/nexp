import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js';
import { categories, subcategories } from '../db/schema.js';

export type SubcategoryResponse = { id: number; name: string };
export type CategoryResponse = {
  id: number;
  name: string;
  subcategories: SubcategoryResponse[];
};

/** This category, if it is this user's. */
const owned = (userId: string, id: number) =>
  and(eq(categories.id, id), eq(categories.userId, userId));

const HAS_EXPENSES =
  'It has expenses. Delete them first, or rename it instead.';

@Injectable()
export class CategoriesService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** This subcategory, if its category is this user's. */
  private ownedSubcategory(userId: string, id: number) {
    return and(
      eq(subcategories.id, id),
      inArray(
        subcategories.categoryId,
        this.db
          .select({ id: categories.id })
          .from(categories)
          .where(eq(categories.userId, userId)),
      ),
    );
  }

  async list(userId: string): Promise<CategoryResponse[]> {
    const rows = await this.db
      .select({
        id: categories.id,
        name: categories.name,
        subcategoryId: subcategories.id,
        subcategoryName: subcategories.name,
      })
      .from(categories)
      .leftJoin(subcategories, eq(subcategories.categoryId, categories.id))
      .where(eq(categories.userId, userId))
      .orderBy(asc(categories.name), asc(subcategories.name));

    const byId = new Map<number, CategoryResponse>();
    for (const row of rows) {
      let category = byId.get(row.id);
      if (!category) {
        category = { id: row.id, name: row.name, subcategories: [] };
        byId.set(row.id, category);
      }
      if (row.subcategoryId !== null && row.subcategoryName !== null) {
        category.subcategories.push({
          id: row.subcategoryId,
          name: row.subcategoryName,
        });
      }
    }
    return [...byId.values()];
  }

  async create(userId: string, name: string): Promise<CategoryResponse> {
    try {
      const [category] = await this.db
        .insert(categories)
        .values({ userId, name })
        .returning({ id: categories.id, name: categories.name });
      return { ...category, subcategories: [] };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A category with this name exists');
      }
      throw error;
    }
  }

  async rename(
    userId: string,
    id: number,
    name: string,
  ): Promise<{ id: number; name: string }> {
    try {
      const [category] = await this.db
        .update(categories)
        .set({ name })
        .where(owned(userId, id))
        .returning({ id: categories.id, name: categories.name });
      if (!category) throw new NotFoundException('Category not found');
      return category;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A category with this name exists');
      }
      throw error;
    }
  }

  /** Deletes its subcategories too, unless one of them has expenses. */
  async remove(userId: string, id: number): Promise<void> {
    try {
      const deleted = await this.db
        .delete(categories)
        .where(owned(userId, id))
        .returning({ id: categories.id });
      if (!deleted.length) throw new NotFoundException('Category not found');
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(HAS_EXPENSES);
      }
      throw error;
    }
  }

  async createSubcategory(
    userId: string,
    categoryId: number,
    name: string,
  ): Promise<SubcategoryResponse> {
    const [category] = await this.db
      .select({ id: categories.id })
      .from(categories)
      .where(owned(userId, categoryId));
    if (!category) throw new NotFoundException('Category not found');
    try {
      const [subcategory] = await this.db
        .insert(subcategories)
        .values({ categoryId, name })
        .returning({ id: subcategories.id, name: subcategories.name });
      return subcategory;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'This category has a subcategory with this name',
        );
      }
      if (isForeignKeyViolation(error)) {
        throw new NotFoundException('Category not found');
      }
      throw error;
    }
  }

  async renameSubcategory(
    userId: string,
    id: number,
    name: string,
  ): Promise<SubcategoryResponse> {
    try {
      const [subcategory] = await this.db
        .update(subcategories)
        .set({ name })
        .where(this.ownedSubcategory(userId, id))
        .returning({ id: subcategories.id, name: subcategories.name });
      if (!subcategory) throw new NotFoundException('Subcategory not found');
      return subcategory;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'This category has a subcategory with this name',
        );
      }
      throw error;
    }
  }

  async removeSubcategory(userId: string, id: number): Promise<void> {
    try {
      const deleted = await this.db
        .delete(subcategories)
        .where(this.ownedSubcategory(userId, id))
        .returning({ id: subcategories.id });
      if (!deleted.length) {
        throw new NotFoundException('Subcategory not found');
      }
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(HAS_EXPENSES);
      }
      throw error;
    }
  }
}
