import {
  BadRequestException,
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
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsString, IsUUID, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { Cart, CartItem, Coupon, CouponDiscountType, ProductVariant } from '@/database/entities';
import { CurrentUser } from '@/common/decorators/auth.decorators';

class AddToCartDto {
  @IsUUID('4')
  variantId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}

class UpdateCartItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}

class ApplyCouponDto {
  @IsString()
  code!: string;
}

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart) private readonly cartRepo: Repository<Cart>,
    @InjectRepository(CartItem) private readonly itemRepo: Repository<CartItem>,
    @InjectRepository(ProductVariant) private readonly variantRepo: Repository<ProductVariant>,
    @InjectRepository(Coupon) private readonly couponRepo: Repository<Coupon>,
  ) {}

  private async getOrCreateCart(userId: string): Promise<Cart> {
    let cart = await this.cartRepo.findOne({
      where: { userId },
      relations: [
        'items',
        'items.variant',
        'items.variant.product',
        'items.variant.product.images',
        'items.variant.inventory',
      ],
    });
    if (!cart) {
      cart = await this.cartRepo.save(this.cartRepo.create({ userId }));
      cart.items = [];
    }
    return cart;
  }

  private async buildCartSummary(cart: Cart) {
    const items = cart.items || [];
    let subtotal = 0;
    for (const item of items) {
      const price = Number(item.variant?.price ?? item.unitPriceSnapshot);
      subtotal += price * item.quantity;
    }

    let discountTotal = 0;
    let appliedCoupon: Coupon | null = null;
    if (cart.couponCode) {
      const coupon = await this.couponRepo.findOne({
        where: { code: cart.couponCode, isActive: true },
      });
      const now = Date.now();
      if (
        coupon &&
        (!coupon.startsAt || coupon.startsAt.getTime() <= now) &&
        (!coupon.expiresAt || coupon.expiresAt.getTime() >= now) &&
        (!coupon.minOrderAmount || subtotal >= Number(coupon.minOrderAmount)) &&
        (!coupon.usageLimit || coupon.usageCount < coupon.usageLimit)
      ) {
        appliedCoupon = coupon;
        if (coupon.discountType === CouponDiscountType.PERCENTAGE) {
          discountTotal = (subtotal * Number(coupon.discountValue)) / 100;
          if (coupon.maxDiscountAmount) {
            discountTotal = Math.min(discountTotal, Number(coupon.maxDiscountAmount));
          }
        } else {
          discountTotal = Math.min(subtotal, Number(coupon.discountValue));
        }
      }
    }

    const discountedSubtotal = Math.max(0, subtotal - discountTotal);
    const estimatedTax = Number((discountedSubtotal * 0.08).toFixed(2));
    const estimatedShipping = discountedSubtotal >= 100 || discountedSubtotal === 0 ? 0 : 9.99;
    const grandTotal = Number((discountedSubtotal + estimatedTax + estimatedShipping).toFixed(2));

    return {
      id: cart.id,
      couponCode: appliedCoupon ? appliedCoupon.code : null,
      items,
      subtotal: Number(subtotal.toFixed(2)),
      discountTotal: Number(discountTotal.toFixed(2)),
      estimatedTax,
      estimatedShipping,
      grandTotal,
    };
  }

  async getCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    return this.buildCartSummary(cart);
  }

  async addItem(userId: string, dto: AddToCartDto) {
    const variant = await this.variantRepo.findOne({
      where: { id: dto.variantId, isActive: true },
      relations: ['inventory'],
    });
    if (!variant) throw new NotFoundException('Product variant not found');
    const available =
      (variant.inventory?.quantityOnHand || 0) - (variant.inventory?.quantityReserved || 0);
    if (available < dto.quantity) {
      throw new BadRequestException(`Only ${Math.max(0, available)} units available in stock`);
    }

    const cart = await this.getOrCreateCart(userId);
    const existing = await this.itemRepo.findOne({
      where: { cartId: cart.id, variantId: dto.variantId },
    });

    if (existing) {
      const nextQty = existing.quantity + dto.quantity;
      if (available < nextQty) {
        throw new BadRequestException(`Only ${Math.max(0, available)} units available in stock`);
      }
      existing.quantity = nextQty;
      existing.unitPriceSnapshot = variant.price;
      await this.itemRepo.save(existing);
    } else {
      await this.itemRepo.save(
        this.itemRepo.create({
          cartId: cart.id,
          variantId: variant.id,
          quantity: dto.quantity,
          unitPriceSnapshot: variant.price,
        }),
      );
    }
    return this.getCart(userId);
  }

  async updateItem(userId: string, itemId: string, dto: UpdateCartItemDto) {
    const cart = await this.getOrCreateCart(userId);
    const item = await this.itemRepo.findOne({
      where: { id: itemId, cartId: cart.id },
      relations: ['variant', 'variant.inventory'],
    });
    if (!item) throw new NotFoundException('Cart item not found');
    const available =
      (item.variant.inventory?.quantityOnHand || 0) -
      (item.variant.inventory?.quantityReserved || 0);
    if (available < dto.quantity) {
      throw new BadRequestException(`Only ${Math.max(0, available)} units available in stock`);
    }
    item.quantity = dto.quantity;
    await this.itemRepo.save(item);
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    const cart = await this.getOrCreateCart(userId);
    await this.itemRepo.delete({ id: itemId, cartId: cart.id });
    return this.getCart(userId);
  }

  async applyCoupon(userId: string, dto: ApplyCouponDto) {
    const code = dto.code.trim().toUpperCase();
    const coupon = await this.couponRepo.findOne({ where: { code, isActive: true } });
    if (!coupon) throw new BadRequestException('Invalid or expired coupon code');
    const cart = await this.getOrCreateCart(userId);
    cart.couponCode = code;
    await this.cartRepo.save(cart);
    return this.getCart(userId);
  }

  async removeCoupon(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    cart.couponCode = null;
    await this.cartRepo.save(cart);
    return this.getCart(userId);
  }

  async clearCart(userId: string) {
    const cart = await this.cartRepo.findOne({ where: { userId } });
    if (cart) {
      await this.itemRepo.delete({ cartId: cart.id });
      await this.cartRepo.update(cart.id, { couponCode: null });
    }
  }
}

@ApiTags('Cart')
@ApiBearerAuth()
@Controller({ path: 'cart', version: '1' })
export class CartController {
  constructor(private readonly service: CartService) {}

  @Get()
  getCart(@CurrentUser('id') userId: string) {
    return this.service.getCart(userId);
  }

  @Post('items')
  addItem(@CurrentUser('id') userId: string, @Body() dto: AddToCartDto) {
    return this.service.addItem(userId, dto);
  }

  @Patch('items/:itemId')
  updateItem(
    @CurrentUser('id') userId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.service.updateItem(userId, itemId, dto);
  }

  @Delete('items/:itemId')
  removeItem(@CurrentUser('id') userId: string, @Param('itemId', ParseUUIDPipe) itemId: string) {
    return this.service.removeItem(userId, itemId);
  }

  @Post('coupon')
  applyCoupon(@CurrentUser('id') userId: string, @Body() dto: ApplyCouponDto) {
    return this.service.applyCoupon(userId, dto);
  }

  @Delete('coupon')
  removeCoupon(@CurrentUser('id') userId: string) {
    return this.service.removeCoupon(userId);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Cart, CartItem, ProductVariant, Coupon])],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
