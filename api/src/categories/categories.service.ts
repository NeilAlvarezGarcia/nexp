import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js';
import { categories, subcategories } from '../db/schema.js';

export type SubcategoryResponse = { id: number; name: string };
export type CategoryResponse = {
  id: number;
  name: string;
  subcategories: SubcategoryResponse[];
};

const HAS_EXPENSES =
  'It has expenses. Delete them first, or rename it instead.';

@Injectable()
export class CategoriesService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async list(): Promise<CategoryResponse[]> {
    const rows = await this.db
      .select({
        id: categories.id,
        name: categories.name,
        subcategoryId: subcategories.id,
        subcategoryName: subcategories.name,
      })
      .from(categories)
      .leftJoin(subcategories, eq(subcategories.categoryId, categories.id))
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

  async create(name: string): Promise<CategoryResponse> {
    try {
      const [category] = await this.db
        .insert(categories)
        .values({ name })
        .returning();
      return { ...category, subcategories: [] };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A category with this name exists');
      }
      throw error;
    }
  }

  async rename(
    id: number,
    name: string,
  ): Promise<{ id: number; name: string }> {
    try {
      const [category] = await this.db
        .update(categories)
        .set({ name })
        .where(eq(categories.id, id))
        .returning();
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
  async remove(id: number): Promise<void> {
    try {
      const deleted = await this.db
        .delete(categories)
        .where(eq(categories.id, id))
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
    categoryId: number,
    name: string,
  ): Promise<SubcategoryResponse> {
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
    id: number,
    name: string,
  ): Promise<SubcategoryResponse> {
    try {
      const [subcategory] = await this.db
        .update(subcategories)
        .set({ name })
        .where(eq(subcategories.id, id))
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

  async removeSubcategory(id: number): Promise<void> {
    try {
      const deleted = await this.db
        .delete(subcategories)
        .where(eq(subcategories.id, id))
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
