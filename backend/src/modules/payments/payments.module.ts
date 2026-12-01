import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { createHmac, timingSafeEqual } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import {
  Inventory,
  InventoryMovement,
  InventoryMovementType,
  NotificationType,
  Order,
  OrderPaymentStatus,
  OrderStatus,
  Payment,
  PaymentStatus,
  Product,
  Refund,
  RefundStatus,
} from '@/database/entities';
import { CurrentUser, Public, RequirePermissions } from '@/common/decorators/auth.decorators';
import {
  PaginationQueryDto,
  buildPaginatedResult,
  getPaginationParams,
} from '@/common/dto/pagination.dto';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';
import { NotificationsService } from '@/modules/notifications/notifications.module';

class CreatePaymentIntentDto {
  @IsUUID('4')
  orderId!: string;

  @IsOptional()
  @IsString()
  provider?: string;
}

class WebhookPayloadDto {
  @IsString()
  providerPaymentId!: string;

  @IsString()
  eventType!: 'payment.succeeded' | 'payment.failed';

  @IsOptional()
  @IsString()
  failureReason?: string;
}

class CreateRefundDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsString()
  reason!: string;
}

class PaymentQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  status?: PaymentStatus;
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment) private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(Refund) private readonly refundRepo: Repository<Refund>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  verifyWebhookSignature(payload: unknown, signatureHeader?: string): boolean {
    if (!signatureHeader) return false;
    const secret = this.configService.get<string>(
      'PAYMENT_WEBHOOK_SECRET',
      'whsec_dev_change_in_production',
    );
    const expected = createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
    const actualBuf = Buffer.from(signatureHeader.replace(/^sha256=/, ''), 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (actualBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(actualBuf, expectedBuf);
  }

  async createIntent(userId: string, dto: CreatePaymentIntentDto) {
    const order = await this.orderRepo.findOne({ where: { id: dto.orderId, userId } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.paymentStatus === OrderPaymentStatus.PAID) {
      throw new BadRequestException('Order is already paid');
    }

    const provider = dto.provider || 'stripe';
    const providerPaymentId = `pi_${order.orderNumber}_${Date.now()}`;
    const payment = await this.paymentRepo.save(
      this.paymentRepo.create({
        orderId: order.id,
        provider,
        providerPaymentId,
        amount: order.grandTotal,
        currency: order.currency,
        status: PaymentStatus.PENDING,
        metadata: {
          clientSecret: `${providerPaymentId}_secret_${Math.random().toString(36).slice(2, 10)}`,
        },
      }),
    );

    return {
      paymentId: payment.id,
      providerPaymentId: payment.providerPaymentId,
      clientSecret: payment.metadata.clientSecret,
      amount: Number(payment.amount),
      currency: payment.currency,
    };
  }

  /**
   * Trusted server-side webhook handler.
   * Verifies HMAC-SHA256 signature before confirming payment and finalizing inventory deduction.
   */
  async handleWebhook(dto: WebhookPayloadDto, signatureHeader?: string) {
    if (!this.verifyWebhookSignature(dto, signatureHeader)) {
      throw new UnauthorizedException('Invalid payment webhook signature');
    }

    return this.confirmPaymentInternal(dto.providerPaymentId, dto.eventType, dto.failureReason);
  }

  /**
   * Server-side confirmation helper (called by verified webhook or server-side gateway lookup).
   */
  async confirmPaymentInternal(
    providerPaymentId: string,
    eventType: 'payment.succeeded' | 'payment.failed',
    failureReason?: string,
  ) {
    const result = await this.dataSource.transaction(async (manager) => {
      const payment = await manager.findOne(Payment, {
        where: { providerPaymentId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!payment) throw new NotFoundException('Payment record not found');

      if (payment.status === PaymentStatus.SUCCEEDED) {
        return { alreadyProcessed: true, payment };
      }

      const order = await manager.findOne(Order, {
        where: { id: payment.orderId },
        relations: ['items', 'user'],
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException('Order not found');

      if (eventType === 'payment.succeeded') {
        payment.status = PaymentStatus.SUCCEEDED;
        payment.verifiedAt = new Date();
        order.paymentStatus = OrderPaymentStatus.PAID;
        if (order.status === OrderStatus.PENDING) {
          order.status = OrderStatus.CONFIRMED;
        }

        // Convert reserved stock into actual sale deduction
        for (const item of order.items) {
          const inv = await manager.findOne(Inventory, {
            where: { variantId: item.variantId },
            lock: { mode: 'pessimistic_write' },
          });
          if (inv) {
            inv.quantityReserved = Math.max(0, inv.quantityReserved - item.quantity);
            inv.quantityOnHand = Math.max(0, inv.quantityOnHand - item.quantity);
            await manager.save(Inventory, inv);
            await manager.save(
              InventoryMovement,
              manager.create(InventoryMovement, {
                inventoryId: inv.id,
                type: InventoryMovementType.SALE,
                quantityDelta: -item.quantity,
                quantityAfter: inv.quantityOnHand,
                referenceType: 'order',
                referenceId: order.id,
                reason: `Payment verified for ${order.orderNumber}`,
              }),
            );
          }
          await manager.increment(Product, { id: item.productId }, 'salesCount', item.quantity);
        }
      } else {
        payment.status = PaymentStatus.FAILED;
        payment.failureReason = failureReason || 'Gateway payment failed';
        order.paymentStatus = OrderPaymentStatus.FAILED;
      }

      await manager.save(Payment, payment);
      await manager.save(Order, order);
      return { alreadyProcessed: false, payment, order };
    });

    if (!result.alreadyProcessed && result.order) {
      await this.notifications.createAndDispatch({
        userId: result.order.userId,
        email: result.order.user?.email,
        type: NotificationType.PAYMENT_UPDATE,
        title:
          eventType === 'payment.succeeded'
            ? `Payment confirmed for ${result.order.orderNumber}`
            : `Payment failed for ${result.order.orderNumber}`,
        message:
          eventType === 'payment.succeeded'
            ? `We verified your payment of $${result.payment.amount}.`
            : `Your payment failed: ${result.payment.failureReason}`,
        data: { orderId: result.order.id, paymentStatus: result.order.paymentStatus },
      });
      if (eventType === 'payment.succeeded' && result.order.user?.email) {
        await this.notifications.enqueueInvoiceGeneration(result.order.id, result.order.user.email);
      }
    }

    return result.payment;
  }

  async listPayments(query: PaymentQueryDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const qb = this.paymentRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.order', 'order')
      .leftJoinAndSelect('p.refunds', 'refunds')
      .orderBy('p.createdAt', 'DESC')
      .skip(skip)
      .take(limit);
    if (query.status) qb.where('p.status = :status', { status: query.status });
    if (query.search) {
      qb.andWhere('(p.providerPaymentId ILIKE :q OR order.orderNumber ILIKE :q)', {
        q: `%${query.search}%`,
      });
    }
    const [items, total] = await qb.getManyAndCount();
    return buildPaginatedResult(items, total, page, limit);
  }

  async refundPayment(paymentId: string, dto: CreateRefundDto, actorUserId: string) {
    const refund = await this.dataSource.transaction(async (manager) => {
      const payment = await manager.findOne(Payment, {
        where: { id: paymentId },
        relations: ['refunds', 'order'],
        lock: { mode: 'pessimistic_write' },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status !== PaymentStatus.SUCCEEDED) {
        throw new BadRequestException('Only succeeded payments can be refunded');
      }

      const alreadyRefunded = (payment.refunds || [])
        .filter((r) => r.status === RefundStatus.SUCCEEDED)
        .reduce((acc, r) => acc + Number(r.amount), 0);
      if (alreadyRefunded + dto.amount > Number(payment.amount)) {
        throw new BadRequestException('Refund amount exceeds remaining captured amount');
      }

      const created = await manager.save(
        Refund,
        manager.create(Refund, {
          paymentId,
          providerRefundId: `re_${Date.now()}`,
          amount: dto.amount.toFixed(2),
          reason: dto.reason,
          status: RefundStatus.SUCCEEDED,
          processedByUserId: actorUserId,
        }),
      );

      const fullyRefunded = alreadyRefunded + dto.amount >= Number(payment.amount);
      if (fullyRefunded) {
        payment.status = PaymentStatus.REFUNDED;
        payment.order.paymentStatus = OrderPaymentStatus.REFUNDED;
        payment.order.status = OrderStatus.REFUNDED;
      } else {
        payment.order.paymentStatus = OrderPaymentStatus.PARTIALLY_REFUNDED;
      }
      await manager.save(Payment, payment);
      await manager.save(Order, payment.order);
      return created;
    });

    await this.auditLogs.record({
      actorUserId,
      action: 'payments.refund',
      resource: 'refunds',
      resourceId: refund.id,
      changes: { paymentId, amount: dto.amount, reason: dto.reason },
    });

    return refund;
  }
}

@ApiTags('Payments')
@Controller({ path: 'payments', version: '1' })
export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  @ApiBearerAuth()
  @Post('intent')
  createIntent(@CurrentUser('id') userId: string, @Body() dto: CreatePaymentIntentDto) {
    return this.service.createIntent(userId, dto);
  }

  @Public()
  @Post('webhook')
  webhook(
    @Body() dto: WebhookPayloadDto,
    @Headers('x-webhook-signature') signatureHeader?: string,
  ) {
    return this.service.handleWebhook(dto, signatureHeader);
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermissions('payments:read')
  list(@Query() query: PaymentQueryDto) {
    return this.service.listPayments(query);
  }

  @ApiBearerAuth()
  @Post(':id/refund')
  @RequirePermissions('payments:refund')
  refund(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateRefundDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.refundPayment(id, dto, actorId);
  }
}

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, Order, Refund, Inventory, InventoryMovement, Product]),
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
