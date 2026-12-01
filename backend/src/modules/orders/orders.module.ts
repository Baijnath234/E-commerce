import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Header,
  Headers,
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
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import {
  Cart,
  CartItem,
  Coupon,
  CouponDiscountType,
  CouponUsage,
  Inventory,
  InventoryMovement,
  InventoryMovementType,
  NotificationType,
  Order,
  OrderItem,
  OrderPaymentStatus,
  OrderStatus,
  Product,
  ProductVariant,
  ShippingMethod,
  User,
} from '@/database/entities';
import { CurrentUser, RequirePermissions } from '@/common/decorators/auth.decorators';
import {
  PaginationQueryDto,
  buildPaginatedResult,
  getPaginationParams,
} from '@/common/dto/pagination.dto';

class AdminOrderQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @IsEnum(OrderPaymentStatus)
  paymentStatus?: OrderPaymentStatus;
}
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';
import { NotificationsService } from '@/modules/notifications/notifications.module';

class CheckoutItemDto {
  @IsUUID('4')
  variantId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class CreateOrderDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CheckoutItemDto)
  items?: CheckoutItemDto[];

  @IsObject()
  shippingAddress!: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  billingAddress?: Record<string, unknown>;

  @IsOptional()
  @IsUUID('4')
  shippingMethodId?: string;

  @IsOptional()
  @IsString()
  couponCode?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}

class ReturnRequestDto {
  @IsString()
  reason!: string;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async createOrder(userId: string, dto: CreateOrderDto, headerIdempotencyKey?: string) {
    const idempotencyKey = (headerIdempotencyKey || dto.idempotencyKey || '').trim();
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header or idempotencyKey field is required');
    }

    // Fast path idempotency check
    const existingOrder = await this.orderRepo.findOne({
      where: { idempotencyKey },
      relations: ['items', 'payments', 'shipments'],
    });
    if (existingOrder) {
      if (existingOrder.userId !== userId) {
        throw new ConflictException('Idempotency key conflict');
      }
      return existingOrder;
    }

    const createdOrder = await this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, { where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');

      let lineInputs = dto.items || [];
      let cartCouponCode: string | null = null;
      const cart = await manager.findOne(Cart, { where: { userId }, relations: ['items'] });

      if (lineInputs.length === 0) {
        if (!cart || !cart.items?.length) {
          throw new BadRequestException('Cart is empty');
        }
        lineInputs = cart.items.map((ci) => ({ variantId: ci.variantId, quantity: ci.quantity }));
        cartCouponCode = cart.couponCode;
      }

      // Deterministic sort by variantId to eliminate deadlocks on concurrent checkouts
      const sortedInputs = [...lineInputs].sort((a, b) => a.variantId.localeCompare(b.variantId));

      let subtotal = 0;
      const preparedItems: Array<{
        variant: ProductVariant;
        inventory: Inventory;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }> = [];

      for (const itemInput of sortedInputs) {
        const inventory = await manager.findOne(Inventory, {
          where: { variantId: itemInput.variantId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!inventory) {
          throw new NotFoundException(`Inventory not found for variant ${itemInput.variantId}`);
        }
        const variant = await manager.findOne(ProductVariant, {
          where: { id: itemInput.variantId, isActive: true },
          relations: ['product'],
        });
        if (!variant) {
          throw new NotFoundException(`Product variant ${itemInput.variantId} unavailable`);
        }

        const available = inventory.quantityOnHand - inventory.quantityReserved;
        if (available < itemInput.quantity) {
          throw new ConflictException(
            `Insufficient stock for ${variant.name} (SKU: ${variant.sku}). Available: ${Math.max(0, available)}`,
          );
        }

        const unitPrice = Number(variant.price);
        const lineTotal = Number((unitPrice * itemInput.quantity).toFixed(2));
        subtotal += lineTotal;

        preparedItems.push({
          variant,
          inventory,
          quantity: itemInput.quantity,
          unitPrice,
          lineTotal,
        });
      }

      // Coupon validation & atomic usage increment
      let discountTotal = 0;
      let appliedCoupon: Coupon | null = null;
      const rawCode = (dto.couponCode || cartCouponCode || '').trim().toUpperCase();
      if (rawCode) {
        const coupon = await manager.findOne(Coupon, {
          where: { code: rawCode, isActive: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (!coupon) throw new BadRequestException('Invalid coupon code');
        const now = Date.now();
        if (coupon.startsAt && coupon.startsAt.getTime() > now) {
          throw new BadRequestException('Coupon is not yet active');
        }
        if (coupon.expiresAt && coupon.expiresAt.getTime() < now) {
          throw new BadRequestException('Coupon has expired');
        }
        if (coupon.minOrderAmount && subtotal < Number(coupon.minOrderAmount)) {
          throw new BadRequestException(
            `Minimum order amount for ${coupon.code} is ${coupon.minOrderAmount}`,
          );
        }
        if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
          throw new BadRequestException('Coupon usage limit reached');
        }
        if (coupon.usageLimitPerUser) {
          const userUsageCount = await manager.count(CouponUsage, {
            where: { couponId: coupon.id, userId },
          });
          if (userUsageCount >= coupon.usageLimitPerUser) {
            throw new BadRequestException('Per-user coupon usage limit reached');
          }
        }

        if (coupon.discountType === CouponDiscountType.PERCENTAGE) {
          discountTotal = (subtotal * Number(coupon.discountValue)) / 100;
          if (coupon.maxDiscountAmount) {
            discountTotal = Math.min(discountTotal, Number(coupon.maxDiscountAmount));
          }
        } else {
          discountTotal = Math.min(subtotal, Number(coupon.discountValue));
        }
        discountTotal = Number(discountTotal.toFixed(2));
        appliedCoupon = coupon;
      }

      const discountedSubtotal = Math.max(0, subtotal - discountTotal);
      let shippingTotal = discountedSubtotal >= 100 ? 0 : 9.99;
      if (dto.shippingMethodId) {
        const method = await manager.findOne(ShippingMethod, {
          where: { id: dto.shippingMethodId, isActive: true },
        });
        if (!method) throw new BadRequestException('Invalid shipping method');
        const threshold = method.freeShippingThreshold
          ? Number(method.freeShippingThreshold)
          : null;
        shippingTotal =
          threshold !== null && discountedSubtotal >= threshold ? 0 : Number(method.rate);
      }

      const taxTotal = Number((discountedSubtotal * 0.08).toFixed(2));
      const grandTotal = Number((discountedSubtotal + taxTotal + shippingTotal).toFixed(2));
      const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;

      const order = await manager.save(
        Order,
        manager.create(Order, {
          orderNumber,
          idempotencyKey,
          userId,
          status: OrderStatus.PENDING,
          paymentStatus: OrderPaymentStatus.PENDING,
          subtotal: subtotal.toFixed(2),
          discountTotal: discountTotal.toFixed(2),
          taxTotal: taxTotal.toFixed(2),
          shippingTotal: shippingTotal.toFixed(2),
          grandTotal: grandTotal.toFixed(2),
          couponCode: appliedCoupon?.code ?? null,
          shippingMethodId: dto.shippingMethodId ?? null,
          shippingAddress: dto.shippingAddress,
          billingAddress: dto.billingAddress || dto.shippingAddress,
          notes: dto.notes ?? null,
        }),
      );

      for (const pItem of preparedItems) {
        await manager.save(
          OrderItem,
          manager.create(OrderItem, {
            orderId: order.id,
            productId: pItem.variant.productId,
            variantId: pItem.variant.id,
            sku: pItem.variant.sku,
            productName: pItem.variant.product?.name || pItem.variant.name,
            variantName: pItem.variant.name,
            quantity: pItem.quantity,
            unitPrice: pItem.unitPrice.toFixed(2),
            lineTotal: pItem.lineTotal.toFixed(2),
          }),
        );

        // Reserve stock atomically inside the transaction
        pItem.inventory.quantityReserved += pItem.quantity;
        await manager.save(Inventory, pItem.inventory);
        await manager.save(
          InventoryMovement,
          manager.create(InventoryMovement, {
            inventoryId: pItem.inventory.id,
            type: InventoryMovementType.RESERVATION,
            quantityDelta: -pItem.quantity,
            quantityAfter: pItem.inventory.quantityOnHand - pItem.inventory.quantityReserved,
            referenceType: 'order',
            referenceId: order.id,
            actorUserId: userId,
            reason: `Reserved for order ${orderNumber}`,
          }),
        );
      }

      if (appliedCoupon) {
        appliedCoupon.usageCount += 1;
        await manager.save(Coupon, appliedCoupon);
        await manager.save(
          CouponUsage,
          manager.create(CouponUsage, {
            couponId: appliedCoupon.id,
            userId,
            orderId: order.id,
            discountApplied: discountTotal.toFixed(2),
          }),
        );
      }

      if (cart) {
        await manager.delete(CartItem, { cartId: cart.id });
        await manager.update(Cart, cart.id, { couponCode: null });
      }

      return { order, userEmail: user.email, preparedItems };
    });

    await this.notifications.createAndDispatch({
      userId,
      email: createdOrder.userEmail,
      type: NotificationType.ORDER_CONFIRMATION,
      title: `Order ${createdOrder.order.orderNumber} placed`,
      message: `Thank you! Your order ${createdOrder.order.orderNumber} total is $${createdOrder.order.grandTotal}.`,
      data: { orderId: createdOrder.order.id, orderNumber: createdOrder.order.orderNumber },
    });

    for (const p of createdOrder.preparedItems) {
      const remaining = p.inventory.quantityOnHand - p.inventory.quantityReserved;
      if (remaining <= p.inventory.lowStockThreshold) {
        await this.notifications.enqueueLowStockAlert(p.variant.id, p.variant.sku, remaining);
      }
    }

    return this.findById(createdOrder.order.id, userId, true);
  }

  async findMine(userId: string, query: PaginationQueryDto) {
    const [items, total] = await this.orderRepo.findAndCount({
      where: { userId },
      relations: ['items', 'shipments', 'payments'],
      order: { createdAt: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return buildPaginatedResult(items, total, query.page, query.limit);
  }

  async findAllAdmin(query: AdminOrderQueryDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const qb = this.orderRepo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.user', 'user')
      .leftJoinAndSelect('o.items', 'items')
      .leftJoinAndSelect('o.payments', 'payments')
      .leftJoinAndSelect('o.shipments', 'shipments')
      .orderBy('o.createdAt', query.sortOrder)
      .skip(skip)
      .take(limit);

    if (query.search) {
      qb.andWhere('(o.orderNumber ILIKE :q OR user.email ILIKE :q)', { q: `%${query.search}%` });
    }
    if (query.status) {
      qb.andWhere('o.status = :status', { status: query.status });
    }
    if (query.paymentStatus) {
      qb.andWhere('o.paymentStatus = :paymentStatus', { paymentStatus: query.paymentStatus });
    }

    const [items, total] = await qb.getManyAndCount();
    return buildPaginatedResult(items, total, page, limit);
  }

  async findById(id: string, requesterId: string, isAdmin: boolean) {
    const order = await this.orderRepo.findOne({
      where: { id },
      relations: ['user', 'items', 'payments', 'payments.refunds', 'shipments'],
    });
    if (!order) throw new NotFoundException('Order not found');
    if (!isAdmin && order.userId !== requesterId) {
      throw new ForbiddenException('Access denied to this order');
    }
    return order;
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto, actorUserId: string) {
    const order = await this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(Order, {
        where: { id },
        relations: ['items', 'user'],
        lock: { mode: 'pessimistic_write' },
      });
      if (!existing) throw new NotFoundException('Order not found');

      if (dto.status === OrderStatus.CANCELLED && existing.status !== OrderStatus.CANCELLED) {
        for (const item of existing.items) {
          const inv = await manager.findOne(Inventory, {
            where: { variantId: item.variantId },
            lock: { mode: 'pessimistic_write' },
          });
          if (inv) {
            if (existing.paymentStatus === OrderPaymentStatus.PAID) {
              inv.quantityOnHand += item.quantity;
            } else {
              inv.quantityReserved = Math.max(0, inv.quantityReserved - item.quantity);
            }
            await manager.save(Inventory, inv);
            await manager.save(
              InventoryMovement,
              manager.create(InventoryMovement, {
                inventoryId: inv.id,
                type: InventoryMovementType.RELEASE,
                quantityDelta: item.quantity,
                quantityAfter: inv.quantityOnHand - inv.quantityReserved,
                referenceType: 'order',
                referenceId: existing.id,
                actorUserId,
                reason: `Released on cancellation of ${existing.orderNumber}`,
              }),
            );
          }
        }
      }

      existing.status = dto.status;
      return manager.save(Order, existing);
    });

    await this.auditLogs.record({
      actorUserId,
      action: 'orders.status_update',
      resource: 'orders',
      resourceId: id,
      changes: { status: dto.status },
    });

    return order;
  }

  async requestReturn(id: string, userId: string, dto: ReturnRequestDto) {
    const order = await this.orderRepo.findOne({ where: { id, userId } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== OrderStatus.DELIVERED) {
      throw new BadRequestException('Only delivered orders can be returned');
    }
    order.status = OrderStatus.RETURN_REQUESTED;
    order.returnReason = dto.reason;
    return this.orderRepo.save(order);
  }

  async renderInvoiceHtml(id: string, requesterId: string, isAdmin: boolean): Promise<string> {
    const order = await this.findById(id, requesterId, isAdmin);
    const rows = order.items
      .map(
        (i) =>
          `<tr><td>${i.productName} (${i.variantName})</td><td>${i.sku}</td><td>${i.quantity}</td><td>$${i.unitPrice}</td><td>$${i.lineTotal}</td></tr>`,
      )
      .join('');
    return `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${order.orderNumber}</title>
    <style>body{font-family:sans-serif;padding:32px;color:#111}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{border-bottom:1px solid #ddd;padding:10px;text-align:left}</style>
    </head><body>
    <h1>Invoice ${order.orderNumber}</h1>
    <p>Date: ${new Date(order.createdAt).toISOString().slice(0, 10)} | Status: ${order.status} | Payment: ${order.paymentStatus}</p>
    <table><thead><tr><th>Product</th><th>SKU</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>
    <h3>Subtotal: $${order.subtotal} | Discount: -$${order.discountTotal} | Tax: $${order.taxTotal} | Shipping: $${order.shippingTotal}</h3>
    <h2>Grand Total: $${order.grandTotal}</h2>
    </body></html>`;
  }
}

@ApiTags('Orders')
@ApiBearerAuth()
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Post()
  create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.service.createOrder(userId, dto, idempotencyKey);
  }

  @Get('my')
  findMine(@CurrentUser('id') userId: string, @Query() query: PaginationQueryDto) {
    return this.service.findMine(userId, query);
  }

  @Get()
  @RequirePermissions('orders:read')
  findAllAdmin(@Query() query: AdminOrderQueryDto) {
    return this.service.findAllAdmin(query);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string; permissions: string[]; roles: string[] },
  ) {
    const isAdmin =
      user.roles?.includes('super_admin') || user.permissions?.includes('orders:read');
    return this.service.findById(id, user.id, isAdmin);
  }

  @Get(':id/invoice')
  @Header('Content-Type', 'text/html')
  invoice(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string; permissions: string[]; roles: string[] },
  ) {
    const isAdmin =
      user.roles?.includes('super_admin') || user.permissions?.includes('orders:read');
    return this.service.renderInvoiceHtml(id, user.id, isAdmin);
  }

  @Patch(':id/status')
  @RequirePermissions('orders:write')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.updateStatus(id, dto, actorId);
  }

  @Post(':id/return')
  requestReturn(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: ReturnRequestDto,
  ) {
    return this.service.requestReturn(id, userId, dto);
  }
}

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      Inventory,
      InventoryMovement,
      Product,
      ProductVariant,
      Cart,
      CartItem,
      Coupon,
      CouponUsage,
      ShippingMethod,
      User,
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
