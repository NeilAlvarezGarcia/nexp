import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { idSchema } from '../db/id.schema.js';
import {
  createExpenseSchema,
  listExpensesSchema,
  type CreateExpense,
  type ListExpenses,
} from './expenses.schemas.js';
import { ExpensesService } from './expenses.service.js';

@Controller()
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get('periods/:periodId/summary')
  summary(
    @CurrentUser('id') userId: string,
    @Param('periodId', { schema: idSchema }) periodId: number,
  ) {
    return this.expenses.summary(userId, periodId);
  }

  @Get('periods/:periodId/categories/:categoryId')
  categoryDetail(
    @CurrentUser('id') userId: string,
    @Param('periodId', { schema: idSchema }) periodId: number,
    @Param('categoryId', { schema: idSchema }) categoryId: number,
  ) {
    return this.expenses.categoryDetail(userId, periodId, categoryId);
  }

  @Get('periods/:periodId/expenses')
  list(
    @CurrentUser('id') userId: string,
    @Param('periodId', { schema: idSchema }) periodId: number,
    @Query({ schema: listExpensesSchema }) query: ListExpenses,
  ) {
    return this.expenses.list(userId, periodId, query);
  }

  @Post('periods/:periodId/expenses')
  create(
    @CurrentUser('id') userId: string,
    @Param('periodId', { schema: idSchema }) periodId: number,
    @Body({ schema: createExpenseSchema }) body: CreateExpense,
  ) {
    return this.expenses.create(userId, periodId, body);
  }

  @Delete('expenses/:id')
  @HttpCode(204)
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.expenses.remove(userId, id);
  }
}
