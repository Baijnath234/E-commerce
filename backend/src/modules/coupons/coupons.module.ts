import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Repository } from 'typeorm';
import { Coupon, CouponDiscountType } from '@/database/entities';
import { RequirePermissions } from '@/common/decorators/auth.decorators';
import { PaginationQueryDto, buildPaginatedResult } from '@/common/dto/pagination.dto';

class CreateCouponDto {
  @IsString()
  code!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(CouponDiscountType)
  discountType!: CouponDiscountType;

  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  discountValue!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minOrderAmount?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxDiscountAmount?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  usageLimit?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  usageLimitPerUser?: number | null;

  @IsOptional()
  @IsDateString()
  startsAt?: string | null;

  @IsOptional()
  @IsDateString()
  expiresAt?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@Injectable()
export class CouponsService {
  constructor(@InjectRepository(Coupon) private readonly repo: Repository<Coupon>) {}

  async findAll(query: PaginationQueryDto) {
    const qb = this.repo
      .createQueryBuilder('c')
      .orderBy('c.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);
    if (query.search) {
      qb.where('c.code ILIKE :q', { q: `%${query.search}%` });
    }
    const [items, total] = await qb.getManyAndCount();
    return buildPaginatedResult(items, total, query.page, query.limit);
  }

  create(dto: CreateCouponDto) {
    return this.repo.save(
      this.repo.create({
        ...dto,
        code: dto.code.trim().toUpperCase(),
        discountValue: dto.discountValue.toFixed(2),
        minOrderAmount: dto.minOrderAmount != null ? dto.minOrderAmount.toFixed(2) : null,
        maxDiscountAmount: dto.maxDiscountAmount != null ? dto.maxDiscountAmount.toFixed(2) : null,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      }),
    );
  }

  async update(id: string, dto: Partial<CreateCouponDto>) {
    const coupon = await this.repo.findOne({ where: { id } });
    if (!coupon) throw new NotFoundException('Coupon not found');
    Object.assign(coupon, {
      ...dto,
      code: dto.code ? dto.code.trim().toUpperCase() : coupon.code,
      discountValue:
        dto.discountValue !== undefined ? dto.discountValue.toFixed(2) : coupon.discountValue,
      minOrderAmount:
        dto.minOrderAmount !== undefined
          ? dto.minOrderAmount !== null
            ? dto.minOrderAmount.toFixed(2)
            : null
          : coupon.minOrderAmount,
      maxDiscountAmount:
        dto.maxDiscountAmount !== undefined
          ? dto.maxDiscountAmount !== null
            ? dto.maxDiscountAmount.toFixed(2)
            : null
          : coupon.maxDiscountAmount,
      startsAt:
        dto.startsAt !== undefined
          ? dto.startsAt
            ? new Date(dto.startsAt)
            : null
          : coupon.startsAt,
      expiresAt:
        dto.expiresAt !== undefined
          ? dto.expiresAt
            ? new Date(dto.expiresAt)
            : null
          : coupon.expiresAt,
    });
    return this.repo.save(coupon);
  }

  async remove(id: string) {
    const res = await this.repo.softDelete(id);
    if (!res.affected) throw new NotFoundException('Coupon not found');
    return { deleted: true };
  }
}

@ApiTags('Coupons')
@ApiBearerAuth()
@Controller({ path: 'coupons', version: '1' })
export class CouponsController {
  constructor(private readonly service: CouponsService) {}

  @Get()
  @RequirePermissions('coupons:write')
  findAll(@Query() query: PaginationQueryDto) {
    return this.service.findAll(query);
  }

  @Post()
  @RequirePermissions('coupons:write')
  create(@Body() dto: CreateCouponDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('coupons:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: Partial<CreateCouponDto>) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('coupons:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Coupon])],
  controllers: [CouponsController],
  providers: [CouponsService],
  exports: [CouponsService],
})
export class CouponsModule {}
