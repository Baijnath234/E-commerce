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
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { Repository } from 'typeorm';
import { Brand } from '@/database/entities';
import { Public, RequirePermissions } from '@/common/decorators/auth.decorators';
import { PaginationQueryDto, buildPaginatedResult } from '@/common/dto/pagination.dto';
import { RedisService } from '@/common/redis/redis.module';

class CreateBrandDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@Injectable()
export class BrandsService {
  constructor(
    @InjectRepository(Brand) private readonly repo: Repository<Brand>,
    private readonly redis: RedisService,
  ) {}

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async findAll(query: PaginationQueryDto) {
    const qb = this.repo
      .createQueryBuilder('b')
      .orderBy('b.name', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);
    if (query.search) {
      qb.where('b.name ILIKE :q', { q: `%${query.search}%` });
    }
    const [items, total] = await qb.getManyAndCount();
    return buildPaginatedResult(items, total, query.page, query.limit);
  }

  async create(dto: CreateBrandDto) {
    const saved = await this.repo.save(
      this.repo.create({
        ...dto,
        slug: dto.slug || this.slugify(dto.name),
      }),
    );
    await this.redis.delByPrefix('catalog:');
    return saved;
  }

  async update(id: string, dto: Partial<CreateBrandDto>) {
    const brand = await this.repo.findOne({ where: { id } });
    if (!brand) throw new NotFoundException('Brand not found');
    Object.assign(brand, dto);
    const saved = await this.repo.save(brand);
    await this.redis.delByPrefix('catalog:');
    return saved;
  }

  async remove(id: string) {
    const res = await this.repo.softDelete(id);
    if (!res.affected) throw new NotFoundException('Brand not found');
    await this.redis.delByPrefix('catalog:');
    return { deleted: true };
  }
}

@ApiTags('Brands')
@Controller({ path: 'brands', version: '1' })
export class BrandsController {
  constructor(private readonly service: BrandsService) {}

  @Public()
  @Get()
  findAll(@Query() query: PaginationQueryDto) {
    return this.service.findAll(query);
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions('brands:write')
  create(@Body() dto: CreateBrandDto) {
    return this.service.create(dto);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions('brands:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: Partial<CreateBrandDto>) {
    return this.service.update(id, dto);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions('brands:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Brand])],
  controllers: [BrandsController],
  providers: [BrandsService],
  exports: [BrandsService],
})
export class BrandsModule {}
