import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import { Inventory, InventoryMovement, InventoryMovementType } from '@/database/entities';
import { CurrentUser, RequirePermissions } from '@/common/decorators/auth.decorators';
import {
  PaginationQueryDto,
  buildPaginatedResult,
  getPaginationParams,
} from '@/common/dto/pagination.dto';

class InventoryQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  filter?: 'low_stock' | 'out_of_stock';
}
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';

class AdjustStockDto {
  @Type(() => Number)
  @IsInt()
  quantityDelta!: number;

  @IsEnum(InventoryMovementType)
  type!: InventoryMovementType;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  lowStockThreshold?: number;
}

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Inventory) private readonly invRepo: Repository<Inventory>,
    @InjectRepository(InventoryMovement) private readonly movRepo: Repository<InventoryMovement>,
    private readonly dataSource: DataSource,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async listInventory(query: InventoryQueryDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const qb = this.invRepo
      .createQueryBuilder('inv')
      .leftJoinAndSelect('inv.variant', 'variant')
      .leftJoinAndSelect('variant.product', 'product')
      .orderBy('inv.updatedAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (query.search) {
      qb.andWhere('(variant.sku ILIKE :q OR product.name ILIKE :q)', { q: `%${query.search}%` });
    }
    if (query.filter === 'low_stock') {
      qb.andWhere(
        '(inv.quantityOnHand - inv.quantityReserved) <= inv.lowStockThreshold AND (inv.quantityOnHand - inv.quantityReserved) > 0',
      );
    } else if (query.filter === 'out_of_stock') {
      qb.andWhere('(inv.quantityOnHand - inv.quantityReserved) <= 0');
    }

    const [items, total] = await qb.getManyAndCount();
    return buildPaginatedResult(items, total, page, limit);
  }

  async listMovements(inventoryId: string, query: PaginationQueryDto) {
    const [items, total] = await this.movRepo.findAndCount({
      where: { inventoryId },
      order: { createdAt: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return buildPaginatedResult(items, total, query.page, query.limit);
  }

  async adjustStock(variantId: string, dto: AdjustStockDto, actorUserId: string) {
    const updated = await this.dataSource.transaction(async (manager) => {
      const inv = await manager.findOne(Inventory, {
        where: { variantId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!inv) throw new NotFoundException('Inventory record not found for variant');

      const nextQty = inv.quantityOnHand + dto.quantityDelta;
      if (nextQty < inv.quantityReserved) {
        throw new BadRequestException('Stock cannot drop below currently reserved quantity');
      }

      inv.quantityOnHand = nextQty;
      if (dto.lowStockThreshold !== undefined) {
        inv.lowStockThreshold = dto.lowStockThreshold;
      }
      await manager.save(Inventory, inv);

      await manager.save(
        InventoryMovement,
        manager.create(InventoryMovement, {
          inventoryId: inv.id,
          type: dto.type,
          quantityDelta: dto.quantityDelta,
          quantityAfter: nextQty,
          actorUserId,
          reason: dto.reason || 'Manual stock adjustment',
        }),
      );

      return inv;
    });

    await this.auditLogs.record({
      actorUserId,
      action: 'inventory.adjust',
      resource: 'inventory',
      resourceId: updated.id,
      changes: { variantId, delta: dto.quantityDelta, newOnHand: updated.quantityOnHand },
    });

    return updated;
  }
}

@ApiTags('Inventory')
@ApiBearerAuth()
@Controller({ path: 'inventory', version: '1' })
export class InventoryController {
  constructor(private readonly service: InventoryService) {}

  @Get()
  @RequirePermissions('inventory:read')
  list(@Query() query: InventoryQueryDto) {
    return this.service.listInventory(query);
  }

  @Get(':inventoryId/movements')
  @RequirePermissions('inventory:read')
  movements(
    @Param('inventoryId', ParseUUIDPipe) inventoryId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.service.listMovements(inventoryId, query);
  }

  @Post(':variantId/adjust')
  @RequirePermissions('inventory:write')
  adjust(
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @Body() dto: AdjustStockDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.adjustStock(variantId, dto, actorId);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Inventory, InventoryMovement])],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
