import { Body, Controller, Get, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { saveDataSchema, type SaveData } from './sync.schemas.js';
import { SyncService } from './sync.service.js';

/** The signed-in user's data, as their devices sync it. */
@Controller('data')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Get()
  load(@CurrentUser('id') userId: string) {
    return this.sync.load(userId);
  }

  @Put()
  save(
    @CurrentUser('id') userId: string,
    @Body({ schema: saveDataSchema }) body: SaveData,
  ) {
    return this.sync.save(userId, body.baseVersion, body.data);
  }
}
