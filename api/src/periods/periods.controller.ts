import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { idSchema } from '../db/id.schema.js';
import {
  openPeriodSchema,
  updatePeriodSchema,
  type OpenPeriod,
  type UpdatePeriod,
} from './periods.schemas.js';
import { PeriodsService } from './periods.service.js';

@Controller('periods')
export class PeriodsController {
  constructor(private readonly periods: PeriodsService) {}

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.periods.list(userId);
  }

  @Post()
  open(
    @CurrentUser('id') userId: string,
    @Body({ schema: openPeriodSchema }) body: OpenPeriod,
  ) {
    return this.periods.open(userId, body);
  }

  @Get(':id')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.periods.findOne(userId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updatePeriodSchema }) body: UpdatePeriod,
  ) {
    return this.periods.update(userId, id, body);
  }

  @Post(':id/close')
  @HttpCode(200)
  close(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.periods.close(userId, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  reopen(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.periods.reopen(userId, id);
  }
}
