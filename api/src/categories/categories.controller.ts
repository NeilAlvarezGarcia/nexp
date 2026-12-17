import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { idSchema } from '../db/id.schema.js';
import { nameSchema, type NameBody } from './categories.schemas.js';
import { CategoriesService } from './categories.service.js';

@Controller()
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get('categories')
  list() {
    return this.categories.list();
  }

  @Post('categories')
  create(@Body({ schema: nameSchema }) body: NameBody) {
    return this.categories.create(body.name);
  }

  @Patch('categories/:id')
  rename(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: nameSchema }) body: NameBody,
  ) {
    return this.categories.rename(id, body.name);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.categories.remove(id);
  }

  @Post('categories/:id/subcategories')
  createSubcategory(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: nameSchema }) body: NameBody,
  ) {
    return this.categories.createSubcategory(id, body.name);
  }

  @Patch('subcategories/:id')
  renameSubcategory(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: nameSchema }) body: NameBody,
  ) {
    return this.categories.renameSubcategory(id, body.name);
  }

  @Delete('subcategories/:id')
  @HttpCode(204)
  removeSubcategory(@Param('id', { schema: idSchema }) id: number) {
    return this.categories.removeSubcategory(id);
  }
}
