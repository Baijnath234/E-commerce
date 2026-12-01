import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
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
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { DataSource, In, Repository } from 'typeorm';
import {
  Inventory,
  InventoryMovement,
  InventoryMovementType,
  Product,
  ProductCategory,
  ProductImage,
  ProductStatus,
  ProductVariant,
} from '@/database/entities';
import { CurrentUser, Public, RequirePermissions } from '@/common/decorators/auth.decorators';
import { PaginationQueryDto, SortOrder, buildPaginatedResult } from '@/common/dto/pagination.dto';
import { RedisService } from '@/common/redis/redis.module';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';

class VariantInputDto {
  @IsOptional()
  @IsUUID('4')
  id?: string;

  @IsString()
  sku!: string;

  @IsString()
  name!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  compareAtPrice?: number | null;

  @IsOptional()
  @IsString()
  size?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  initialStock?: number;
}

class ImageInputDto {
  @IsString()
  url!: string;

  @IsOptional()
  @IsString()
  altText?: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

export class CreateProductDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @IsString()
  sku!: string;

  @IsOptional()
  @IsString()
  shortDescription?: string;

  @IsString()
  description!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basePrice!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  compareAtPrice?: number | null;

  @IsOptional()
  @IsUUID('4')
  brandId?: string | null;

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsBoolean()
  isTrending?: boolean;

  @IsOptional()
  @IsString()
  metaTitle?: string;

  @IsOptional()
  @IsString()
  metaDescription?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  categoryIds?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VariantInputDto)
  variants?: VariantInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImageInputDto)
  images?: ImageInputDto[];
}

export class ProductQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID('4')
  categoryId?: string;

  @IsOptional()
  @IsString()
  categorySlug?: string;

  @IsOptional()
  @IsUUID('4')
  brandId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxPrice?: number;

  @IsOptional()
  @IsString()
  featured?: string;

  @IsOptional()
  @IsString()
  trending?: string;

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @IsOptional()
  @IsString()
  inStock?: string;
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductVariant) private readonly variantRepo: Repository<ProductVariant>,
    @InjectRepository(ProductCategory) private readonly pcRepo: Repository<ProductCategory>,
    @InjectRepository(ProductImage) private readonly imageRepo: Repository<ProductImage>,
    private readonly dataSource: DataSource,
    private readonly redis: RedisService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  private sortProductImages(product: Product): Product {
    if (product.images?.length) {
      product.images.sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return a.sortOrder - b.sortOrder;
      });
    }
    return product;
  }

  private normalizeImagesPayload(productId: string, fallbackAlt: string, images: ImageInputDto[]) {
    const primaryIndex = Math.max(
      0,
      images.findIndex((img) => img.isPrimary),
    );
    return images.map((img, idx) => ({
      productId,
      url: img.url,
      altText: img.altText ?? fallbackAlt,
      sortOrder: img.sortOrder ?? idx,
      isPrimary: idx === primaryIndex,
    }));
  }

  async findAll(query: ProductQueryDto, includeDraft = false) {
    const cacheKey = !includeDraft ? `catalog:products:${JSON.stringify(query)}` : null;
    if (cacheKey) {
      const cached = await this.redis.getJson(cacheKey);
      if (cached) return cached;
    }

    const qb = this.productRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.brand', 'brand')
      .leftJoinAndSelect('p.images', 'images')
      .leftJoinAndSelect('p.variants', 'variants')
      .leftJoinAndSelect('variants.inventory', 'inventory')
      .leftJoinAndSelect('p.productCategories', 'pc')
      .leftJoinAndSelect('pc.category', 'category');

    if (!includeDraft) {
      qb.andWhere('p.status = :activeStatus', { activeStatus: ProductStatus.ACTIVE });
    } else if (query.status) {
      qb.andWhere('p.status = :status', { status: query.status });
    }

    if (query.search) {
      qb.andWhere('(p.name ILIKE :q OR p.sku ILIKE :q OR p.shortDescription ILIKE :q)', {
        q: `%${query.search}%`,
      });
    }
    if (query.brandId) {
      qb.andWhere('p.brandId = :brandId', { brandId: query.brandId });
    }
    if (query.categoryId) {
      qb.andWhere('pc.categoryId = :catId', { catId: query.categoryId });
    }
    if (query.categorySlug) {
      qb.andWhere('category.slug = :catSlug', { catSlug: query.categorySlug });
    }
    if (query.minPrice !== undefined) {
      qb.andWhere('p.basePrice >= :minPrice', { minPrice: query.minPrice });
    }
    if (query.maxPrice !== undefined) {
      qb.andWhere('p.basePrice <= :maxPrice', { maxPrice: query.maxPrice });
    }
    if (query.featured === 'true') {
      qb.andWhere('p.isFeatured = true');
    }
    if (query.trending === 'true') {
      qb.andWhere('p.isTrending = true');
    }
    if (query.inStock === 'true') {
      qb.andWhere('(inventory.quantityOnHand - inventory.quantityReserved) > 0');
    }

    const sortColumnMap: Record<string, string> = {
      price: 'p.basePrice',
      basePrice: 'p.basePrice',
      salesCount: 'p.salesCount',
      ratingAvg: 'p.ratingAvg',
      name: 'p.name',
      createdAt: 'p.createdAt',
    };
    const sortCol = sortColumnMap[query.sortBy || 'createdAt'] || 'p.createdAt';
    qb.orderBy(sortCol, query.sortOrder || SortOrder.DESC)
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    const [items, total] = await qb.getManyAndCount();
    items.forEach((p) => this.sortProductImages(p));
    const result = buildPaginatedResult(items, total, query.page, query.limit);

    if (cacheKey) {
      await this.redis.setJson(cacheKey, result, 120);
    }
    return result;
  }

  async findBySlug(slug: string) {
    const cacheKey = `catalog:product:slug:${slug}`;
    const cached = await this.redis.getJson(cacheKey);
    if (cached) return cached;

    const product = await this.productRepo.findOne({
      where: { slug },
      relations: [
        'brand',
        'images',
        'variants',
        'variants.inventory',
        'productCategories',
        'productCategories.category',
      ],
    });
    if (!product) throw new NotFoundException('Product not found');

    const categoryIds = product.productCategories?.map((pc) => pc.categoryId) || [];
    let related: Product[] = [];
    if (categoryIds.length > 0) {
      related = await this.productRepo
        .createQueryBuilder('p')
        .leftJoinAndSelect('p.images', 'images')
        .leftJoin('p.productCategories', 'pc')
        .where('pc.categoryId IN (:...categoryIds)', { categoryIds })
        .andWhere('p.id != :id', { id: product.id })
        .andWhere('p.status = :status', { status: ProductStatus.ACTIVE })
        .take(4)
        .getMany();
    }

    this.sortProductImages(product);
    related.forEach((r) => this.sortProductImages(r));
    const response = { ...product, relatedProducts: related };
    await this.redis.setJson(cacheKey, response, 180);
    return response;
  }

  async findById(id: string) {
    const product = await this.productRepo.findOne({
      where: { id },
      relations: [
        'brand',
        'images',
        'variants',
        'variants.inventory',
        'productCategories',
        'productCategories.category',
      ],
    });
    if (!product) throw new NotFoundException('Product not found');
    return this.sortProductImages(product);
  }

  async create(dto: CreateProductDto, actorUserId?: string) {
    const product = await this.dataSource.transaction(async (manager) => {
      const slug = dto.slug || this.slugify(dto.name);
      const created = await manager.save(
        Product,
        manager.create(Product, {
          name: dto.name,
          slug,
          sku: dto.sku,
          shortDescription: dto.shortDescription ?? null,
          description: dto.description,
          basePrice: dto.basePrice.toFixed(2),
          compareAtPrice: dto.compareAtPrice != null ? dto.compareAtPrice.toFixed(2) : null,
          brandId: dto.brandId ?? null,
          status: dto.status ?? ProductStatus.ACTIVE,
          isFeatured: dto.isFeatured ?? false,
          isTrending: dto.isTrending ?? false,
          metaTitle: dto.metaTitle ?? null,
          metaDescription: dto.metaDescription ?? null,
        }),
      );

      if (dto.categoryIds?.length) {
        await manager.save(
          ProductCategory,
          dto.categoryIds.map((categoryId) =>
            manager.create(ProductCategory, { productId: created.id, categoryId }),
          ),
        );
      }

      if (dto.images?.length) {
        const normalized = this.normalizeImagesPayload(created.id, dto.name, dto.images);
        await manager.save(
          ProductImage,
          normalized.map((img) => manager.create(ProductImage, img)),
        );
      }

      const variantsInput =
        dto.variants && dto.variants.length > 0
          ? dto.variants
          : [
              {
                sku: `${dto.sku}-DEFAULT`,
                name: 'Standard',
                price: dto.basePrice,
                initialStock: 0,
              },
            ];

      for (const v of variantsInput) {
        const variant = await manager.save(
          ProductVariant,
          manager.create(ProductVariant, {
            productId: created.id,
            sku: v.sku,
            name: v.name,
            price: v.price.toFixed(2),
            compareAtPrice: v.compareAtPrice != null ? v.compareAtPrice.toFixed(2) : null,
            size: v.size ?? null,
            color: v.color ?? null,
            options: {
              ...(v.size ? { size: v.size } : {}),
              ...(v.color ? { color: v.color } : {}),
            },
          }),
        );
        const qty = v.initialStock ?? 0;
        const inv = await manager.save(
          Inventory,
          manager.create(Inventory, {
            variantId: variant.id,
            quantityOnHand: qty,
            quantityReserved: 0,
          }),
        );
        if (qty > 0) {
          await manager.save(
            InventoryMovement,
            manager.create(InventoryMovement, {
              inventoryId: inv.id,
              type: InventoryMovementType.RESTOCK,
              quantityDelta: qty,
              quantityAfter: qty,
              actorUserId: actorUserId ?? null,
              reason: 'Initial product creation stock',
            }),
          );
        }
      }

      return created;
    });

    await this.redis.delByPrefix('catalog:');
    if (actorUserId) {
      await this.auditLogs.record({
        actorUserId,
        action: 'products.create',
        resource: 'products',
        resourceId: product.id,
        changes: { name: product.name, sku: product.sku },
      });
    }
    return this.findById(product.id);
  }

  async update(id: string, dto: Partial<CreateProductDto>, actorUserId?: string) {
    await this.dataSource.transaction(async (manager) => {
      const product = await manager.findOne(Product, { where: { id } });
      if (!product) throw new NotFoundException('Product not found');

      Object.assign(product, {
        name: dto.name ?? product.name,
        slug: dto.slug ?? product.slug,
        sku: dto.sku ?? product.sku,
        shortDescription:
          dto.shortDescription !== undefined ? dto.shortDescription : product.shortDescription,
        description: dto.description ?? product.description,
        basePrice: dto.basePrice !== undefined ? dto.basePrice.toFixed(2) : product.basePrice,
        compareAtPrice:
          dto.compareAtPrice !== undefined
            ? dto.compareAtPrice !== null
              ? dto.compareAtPrice.toFixed(2)
              : null
            : product.compareAtPrice,
        brandId: dto.brandId !== undefined ? dto.brandId : product.brandId,
        status: dto.status ?? product.status,
        isFeatured: dto.isFeatured !== undefined ? dto.isFeatured : product.isFeatured,
        isTrending: dto.isTrending !== undefined ? dto.isTrending : product.isTrending,
        metaTitle: dto.metaTitle !== undefined ? dto.metaTitle : product.metaTitle,
        metaDescription:
          dto.metaDescription !== undefined ? dto.metaDescription : product.metaDescription,
      });
      await manager.save(Product, product);

      if (dto.categoryIds) {
        await manager.delete(ProductCategory, { productId: id });
        if (dto.categoryIds.length > 0) {
          await manager.save(
            ProductCategory,
            dto.categoryIds.map((categoryId) =>
              manager.create(ProductCategory, { productId: id, categoryId }),
            ),
          );
        }
      }

      if (dto.images) {
        await manager.delete(ProductImage, { productId: id });
        if (dto.images.length > 0) {
          const normalized = this.normalizeImagesPayload(id, product.name, dto.images);
          await manager.save(
            ProductImage,
            normalized.map((img) => manager.create(ProductImage, img)),
          );
        }
      }
    });

    await this.redis.delByPrefix('catalog:');
    if (actorUserId) {
      await this.auditLogs.record({
        actorUserId,
        action: 'products.update',
        resource: 'products',
        resourceId: id,
        changes: { fields: Object.keys(dto) },
      });
    }
    return this.findById(id);
  }

  async remove(id: string, actorUserId?: string) {
    const res = await this.productRepo.softDelete(id);
    if (!res.affected) throw new NotFoundException('Product not found');
    await this.redis.delByPrefix('catalog:');
    if (actorUserId) {
      await this.auditLogs.record({
        actorUserId,
        action: 'products.delete',
        resource: 'products',
        resourceId: id,
      });
    }
    return { deleted: true };
  }

  async bulkDelete(ids: string[], actorUserId?: string) {
    if (!ids.length) throw new BadRequestException('No product IDs supplied');
    await this.productRepo.softDelete({ id: In(ids) });
    await this.redis.delByPrefix('catalog:');
    if (actorUserId) {
      await this.auditLogs.record({
        actorUserId,
        action: 'products.bulk_delete',
        resource: 'products',
        changes: { ids },
      });
    }
    return { deletedCount: ids.length };
  }

  async exportCsv(): Promise<string> {
    const products = await this.productRepo.find({ relations: ['brand'] });
    const header = 'id,sku,name,slug,basePrice,status,brand\n';
    const rows = products.map((p) =>
      [
        p.id,
        `"${p.sku}"`,
        `"${p.name.replace(/"/g, '""')}"`,
        p.slug,
        p.basePrice,
        p.status,
        `"${p.brand?.name || ''}"`,
      ].join(','),
    );
    return header + rows.join('\n');
  }

  async importCsv(csvContent: string, actorUserId?: string) {
    const lines = csvContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2)
      throw new BadRequestException('CSV must contain header and at least one row');
    const createdIds: string[] = [];
    for (let i = 1; i < lines.length; i++) {
      const [sku, name, basePriceStr, description] = lines[i]
        .split(',')
        .map((s) => s.replace(/^"|"$/g, '').trim());
      if (!sku || !name) continue;
      const basePrice = Number(basePriceStr) || 0;
      const existing = await this.productRepo.findOne({ where: { sku } });
      if (!existing) {
        const p = await this.create(
          {
            sku,
            name,
            basePrice,
            description: description || name,
            status: ProductStatus.ACTIVE,
          },
          actorUserId,
        );
        createdIds.push(p.id);
      }
    }
    return { importedCount: createdIds.length, createdIds };
  }
}

@ApiTags('Products')
@Controller({ path: 'products', version: '1' })
export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  @Public()
  @Get()
  findAll(@Query() query: ProductQueryDto) {
    return this.service.findAll(query, false);
  }

  @ApiBearerAuth()
  @Get('admin')
  @RequirePermissions('products:read')
  findAllAdmin(@Query() query: ProductQueryDto) {
    return this.service.findAll(query, true);
  }

  @ApiBearerAuth()
  @Get('admin/export/csv')
  @RequirePermissions('products:read')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="products.csv"')
  exportCsv() {
    return this.service.exportCsv();
  }

  @ApiBearerAuth()
  @Post('admin/import/csv')
  @RequirePermissions('products:write')
  importCsv(@Body() body: { csv: string }, @CurrentUser('id') actorId: string) {
    return this.service.importCsv(body.csv, actorId);
  }

  @Public()
  @Get('slug/:slug')
  findBySlug(@Param('slug') slug: string) {
    return this.service.findBySlug(slug);
  }

  @Public()
  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findById(id);
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions('products:write')
  create(@Body() dto: CreateProductDto, @CurrentUser('id') actorId: string) {
    return this.service.create(dto, actorId);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions('products:write')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Partial<CreateProductDto>,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.update(id, dto, actorId);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions('products:write')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') actorId: string) {
    return this.service.remove(id, actorId);
  }

  @ApiBearerAuth()
  @Post('bulk-delete')
  @RequirePermissions('products:write')
  bulkDelete(@Body() body: { ids: string[] }, @CurrentUser('id') actorId: string) {
    return this.service.bulkDelete(body.ids || [], actorId);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Product, ProductVariant, ProductCategory, ProductImage])],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
