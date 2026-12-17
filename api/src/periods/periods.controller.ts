import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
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
  list() {
    return this.periods.list();
  }

  @Post()
  open(@Body({ schema: openPeriodSchema }) body: OpenPeriod) {
    return this.periods.open(body);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.periods.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updatePeriodSchema }) body: UpdatePeriod,
  ) {
    return this.periods.update(id, body);
  }

  @Post(':id/close')
  @HttpCode(200)
  close(@Param('id', { schema: idSchema }) id: number) {
    return this.periods.close(id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  reopen(@Param('id', { schema: idSchema }) id: number) {
    return this.periods.reopen(id);
  }
}
