import {
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Repository } from 'typeorm';
import { Wishlist, WishlistItem } from '@/database/entities';
import { CurrentUser } from '@/common/decorators/auth.decorators';

@Injectable()
export class WishlistService {
  constructor(
    @InjectRepository(Wishlist) private readonly wishlistRepo: Repository<Wishlist>,
    @InjectRepository(WishlistItem) private readonly itemRepo: Repository<WishlistItem>,
  ) {}

  private async getOrCreate(userId: string) {
    let wl = await this.wishlistRepo.findOne({
      where: { userId },
      relations: ['items', 'items.product', 'items.product.images'],
    });
    if (!wl) {
      wl = await this.wishlistRepo.save(this.wishlistRepo.create({ userId }));
      wl.items = [];
    }
    return wl;
  }

  getWishlist(userId: string) {
    return this.getOrCreate(userId);
  }

  async addProduct(userId: string, productId: string) {
    const wl = await this.getOrCreate(userId);
    const exists = await this.itemRepo.findOne({ where: { wishlistId: wl.id, productId } });
    if (!exists) {
      await this.itemRepo.save(this.itemRepo.create({ wishlistId: wl.id, productId }));
    }
    return this.getOrCreate(userId);
  }

  async removeProduct(userId: string, productId: string) {
    const wl = await this.getOrCreate(userId);
    await this.itemRepo.delete({ wishlistId: wl.id, productId });
    return this.getOrCreate(userId);
  }
}

@ApiTags('Wishlist')
@ApiBearerAuth()
@Controller({ path: 'wishlist', version: '1' })
export class WishlistController {
  constructor(private readonly service: WishlistService) {}

  @Get()
  getWishlist(@CurrentUser('id') userId: string) {
    return this.service.getWishlist(userId);
  }

  @Post(':productId')
  add(@CurrentUser('id') userId: string, @Param('productId', ParseUUIDPipe) productId: string) {
    return this.service.addProduct(userId, productId);
  }

  @Delete(':productId')
  remove(@CurrentUser('id') userId: string, @Param('productId', ParseUUIDPipe) productId: string) {
    return this.service.removeProduct(userId, productId);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Wishlist, WishlistItem])],
  controllers: [WishlistController],
  providers: [WishlistService],
})
export class WishlistModule {}
