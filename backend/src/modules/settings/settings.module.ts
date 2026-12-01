import { Body, Controller, Get, Injectable, Module, Put } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { Repository } from 'typeorm';
import { StoreSetting } from '@/database/entities';
import { CurrentUser, Public, RequirePermissions } from '@/common/decorators/auth.decorators';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';

class SettingEntryDto {
  @IsString()
  key!: string;

  @IsString()
  group!: string;

  value!: unknown;

  @IsOptional()
  @IsString()
  description?: string;
}

class BulkUpdateSettingsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SettingEntryDto)
  settings!: SettingEntryDto[];
}

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(StoreSetting) private readonly repo: Repository<StoreSetting>,
    private readonly auditLogs: AuditLogsService,
  ) {}

  findAll() {
    return this.repo.find({ order: { group: 'ASC', key: 'ASC' } });
  }

  async getPublicSettings() {
    const items = await this.repo.find({
      where: [{ key: 'store.name' }, { key: 'store.currency' }, { key: 'tax.default_rate' }],
    });
    return items.reduce<Record<string, unknown>>((acc, s) => {
      acc[s.key] = s.value;
      return acc;
    }, {});
  }

  async upsertBulk(dto: BulkUpdateSettingsDto, actorUserId: string) {
    const results: StoreSetting[] = [];
    for (const item of dto.settings) {
      let existing = await this.repo.findOne({ where: { key: item.key } });
      if (existing) {
        existing.value = item.value;
        existing.group = item.group;
        if (item.description !== undefined) existing.description = item.description;
      } else {
        existing = this.repo.create(item);
      }
      results.push(await this.repo.save(existing));
    }

    await this.auditLogs.record({
      actorUserId,
      action: 'settings.update',
      resource: 'store_settings',
      changes: { keys: dto.settings.map((s) => s.key) },
    });

    return results;
  }
}

@ApiTags('Settings')
@Controller({ path: 'settings', version: '1' })
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  @Public()
  @Get('public')
  getPublic() {
    return this.service.getPublicSettings();
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermissions('settings:write')
  findAll() {
    return this.service.findAll();
  }

  @ApiBearerAuth()
  @Put()
  @RequirePermissions('settings:write')
  upsert(@Body() dto: BulkUpdateSettingsDto, @CurrentUser('id') actorId: string) {
    return this.service.upsertBulk(dto, actorId);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([StoreSetting])],
  controllers: [SettingsController],
  providers: [SettingsService],
})
export class SettingsModule {}
