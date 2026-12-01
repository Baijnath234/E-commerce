import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { Order, OrderItem, Product, Review } from '@/database/entities';
import { CurrentUser, Public } from '@/common/decorators/auth.decorators';
import { PaginationQueryDto, buildPaginatedResult } from '@/common/dto/pagination.dto';
import { RedisService } from '@/common/redis/redis.module';

class CreateReviewDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  title?: string;

  @IsString()
  comment!: string;
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review) private readonly reviewRepo: Repository<Review>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(OrderItem) private readonly orderItemRepo: Repository<OrderItem>,
    private readonly redis: RedisService,
  ) {}

  async listForProduct(productId: string, query: PaginationQueryDto) {
    const [items, total] = await this.reviewRepo.findAndCount({
      where: { productId, isApproved: true },
      relations: ['user'],
      order: { createdAt: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return buildPaginatedResult(items, total, query.page, query.limit);
  }

  async createOrUpdate(userId: string, productId: string, dto: CreateReviewDto) {
    const purchased = await this.orderItemRepo
      .createQueryBuilder('oi')
      .innerJoin(Order, 'o', 'o.id = oi.orderId')
      .where('o.userId = :userId AND oi.productId = :productId', { userId, productId })
      .getCount();

    let review = await this.reviewRepo.findOne({ where: { userId, productId } });
    if (review) {
      review.rating = dto.rating;
      review.title = dto.title ?? review.title;
      review.comment = dto.comment;
      review.isVerifiedPurchase = purchased > 0;
    } else {
      review = this.reviewRepo.create({
        userId,
        productId,
        rating: dto.rating,
        title: dto.title ?? null,
        comment: dto.comment,
        isVerifiedPurchase: purchased > 0,
      });
    }
    const saved = await this.reviewRepo.save(review);

    const agg = await this.reviewRepo
      .createQueryBuilder('r')
      .select('AVG(r.rating)', 'avg')
      .addSelect('COUNT(r.id)', 'count')
      .where('r.productId = :productId AND r.isApproved = true', { productId })
      .getRawOne<{ avg: string; count: string }>();

    await this.productRepo.update(productId, {
      ratingAvg: Number(agg?.avg || 0).toFixed(2),
      reviewCount: Number(agg?.count || 0),
    });
    await this.redis.delByPrefix('catalog:');
    return saved;
  }
}

@ApiTags('Reviews')
@Controller({ path: 'products/:productId/reviews', version: '1' })
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Public()
  @Get()
  list(@Param('productId', ParseUUIDPipe) productId: string, @Query() query: PaginationQueryDto) {
    return this.service.listForProduct(productId, query);
  }

  @ApiBearerAuth()
  @Post()
  create(
    @Param('productId', ParseUUIDPipe) productId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.service.createOrUpdate(userId, productId, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Review, Product, OrderItem])],
  controllers: [ReviewsController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
