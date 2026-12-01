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
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { Repository } from 'typeorm';
import { Category } from '@/database/entities';
import { Public, RequirePermissions } from '@/common/decorators/auth.decorators';
import {
  PaginationQueryDto,
  buildPaginatedResult,
  getPaginationParams,
} from '@/common/dto/pagination.dto';
import { RedisService } from '@/common/redis/redis.module';

class CategoryQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  activeOnly?: string;
}

class CreateCategoryDto {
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
  imageUrl?: string;

  @IsOptional()
  @IsUUID('4')
  parentId?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category) private readonly repo: Repository<Category>,
    private readonly redis: RedisService,
  ) {}

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async findAll(query: CategoryQueryDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const qb = this.repo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.parent', 'parent')
      .leftJoinAndSelect('c.children', 'children')
      .orderBy('c.sortOrder', 'ASC')
      .addOrderBy('c.name', 'ASC')
      .skip(skip)
      .take(limit);

    if (query.search) {
      qb.andWhere('c.name ILIKE :q', { q: `%${query.search}%` });
    }
    if (query.activeOnly === 'true') {
      qb.andWhere('c.isActive = true');
    }

    const [items, total] = await qb.getManyAndCount();
    return buildPaginatedResult(items, total, page, limit);
  }

  async findTree() {
    const cacheKey = 'catalog:categories:tree';
    const cached = await this.redis.getJson<Category[]>(cacheKey);
    if (cached) return cached;

    const categories = await this.repo.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });

    const map = new Map<string, Category & { children: Category[] }>();
    for (const c of categories) {
      map.set(c.id, { ...c, children: [] });
    }
    const roots: Category[] = [];
    for (const c of map.values()) {
      if (c.parentId && map.has(c.parentId)) {
        map.get(c.parentId)!.children.push(c);
      } else {
        roots.push(c);
      }
    }

    await this.redis.setJson(cacheKey, roots, 300);
    return roots;
  }

  async create(dto: CreateCategoryDto) {
    const saved = await this.repo.save(
      this.repo.create({
        ...dto,
        slug: dto.slug || this.slugify(dto.name),
      }),
    );
    await this.redis.delByPrefix('catalog:');
    return saved;
  }

  async update(id: string, dto: Partial<CreateCategoryDto>) {
    const cat = await this.repo.findOne({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found');
    Object.assign(cat, dto);
    const saved = await this.repo.save(cat);
    await this.redis.delByPrefix('catalog:');
    return saved;
  }

  async remove(id: string) {
    const res = await this.repo.softDelete(id);
    if (!res.affected) throw new NotFoundException('Category not found');
    await this.redis.delByPrefix('catalog:');
    return { deleted: true };
  }
}

@ApiTags('Categories')
@Controller({ path: 'categories', version: '1' })
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Public()
  @Get()
  findAll(@Query() query: CategoryQueryDto) {
    return this.service.findAll(query);
  }

  @Public()
  @Get('tree')
  findTree() {
    return this.service.findTree();
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions('categories:write')
  create(@Body() dto: CreateCategoryDto) {
    return this.service.create(dto);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions('categories:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: Partial<CreateCategoryDto>) {
    return this.service.update(id, dto);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions('categories:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Category])],
  controllers: [CategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
