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
  summary(@Param('periodId', { schema: idSchema }) periodId: number) {
    return this.expenses.summary(periodId);
  }

  @Get('periods/:periodId/categories/:categoryId')
  categoryDetail(
    @Param('periodId', { schema: idSchema }) periodId: number,
    @Param('categoryId', { schema: idSchema }) categoryId: number,
  ) {
    return this.expenses.categoryDetail(periodId, categoryId);
  }

  @Get('periods/:periodId/expenses')
  list(
    @Param('periodId', { schema: idSchema }) periodId: number,
    @Query({ schema: listExpensesSchema }) query: ListExpenses,
  ) {
    return this.expenses.list(periodId, query);
  }

  @Post('periods/:periodId/expenses')
  create(
    @Param('periodId', { schema: idSchema }) periodId: number,
    @Body({ schema: createExpenseSchema }) body: CreateExpense,
  ) {
    return this.expenses.create(periodId, body);
  }

  @Delete('expenses/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.expenses.remove(id);
  }
}
