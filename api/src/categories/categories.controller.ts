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
import { CurrentUser } from '@nestjs/authentication';
import { idSchema } from '../db/id.schema.js';
import { nameSchema, type NameBody } from './categories.schemas.js';
import { CategoriesService } from './categories.service.js';

@Controller()
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get('categories')
  list(@CurrentUser('id') userId: string) {
    return this.categories.list(userId);
  }

  @Post('categories')
  create(
    @CurrentUser('id') userId: string,
    @Body({ schema: nameSchema }) body: NameBody,
  ) {
    return this.categories.create(userId, body.name);
  }

  @Patch('categories/:id')
  rename(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: nameSchema }) body: NameBody,
  ) {
    return this.categories.rename(userId, id, body.name);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.categories.remove(userId, id);
  }

  @Post('categories/:id/subcategories')
  createSubcategory(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: nameSchema }) body: NameBody,
  ) {
    return this.categories.createSubcategory(userId, id, body.name);
  }

  @Patch('subcategories/:id')
  renameSubcategory(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: nameSchema }) body: NameBody,
  ) {
    return this.categories.renameSubcategory(userId, id, body.name);
  }

  @Delete('subcategories/:id')
  @HttpCode(204)
  removeSubcategory(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.categories.removeSubcategory(userId, id);
  }
}
