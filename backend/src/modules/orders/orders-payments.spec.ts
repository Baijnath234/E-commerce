import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { OrdersService } from './orders.module';
import { PaymentsService } from '../payments/payments.module';
import { createHmac } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { Inventory, Order, Payment, ProductVariant, Refund, User } from '@/database/entities';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';
import { NotificationsService } from '@/modules/notifications/notifications.module';

describe('Orders & Payments Lifecycle + Concurrency', () => {
  it('returns existing order on idempotency key replay without double-charging', async () => {
    const existingOrder = { id: 'ord-1', userId: 'u1', orderNumber: 'ORD-100' };
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: getRepositoryToken(Order),
          useValue: { findOne: jest.fn().mockResolvedValue(existingOrder) },
        },
        { provide: DataSource, useValue: { transaction: jest.fn() } },
        { provide: NotificationsService, useValue: { createAndDispatch: jest.fn() } },
        { provide: AuditLogsService, useValue: { record: jest.fn() } },
      ],
    }).compile();

    const service = moduleRef.get(OrdersService);
    const result = await service.createOrder(
      'u1',
      { shippingAddress: { line1: '123 Main' }, items: [{ variantId: 'v1', quantity: 1 }] },
      'idem-key-123',
    );
    expect(result).toEqual(existingOrder);
  });

  it('prevents overselling when inventory available quantity is insufficient', async () => {
    const mockManager = {
      findOne: jest.fn(async (entity) => {
        if (entity === User) return { id: 'u1', email: 'a@b.com' };
        if (entity === Inventory) return { id: 'inv1', quantityOnHand: 2, quantityReserved: 1 };
        if (entity === ProductVariant)
          return { id: 'v1', sku: 'SKU-1', name: 'Var', price: '50.00' };
        return null;
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: getRepositoryToken(Order),
          useValue: { findOne: jest.fn().mockResolvedValue(null) },
        },
        {
          provide: DataSource,
          useValue: { transaction: jest.fn(async (cb) => cb(mockManager)) },
        },
        { provide: NotificationsService, useValue: { createAndDispatch: jest.fn() } },
        { provide: AuditLogsService, useValue: { record: jest.fn() } },
      ],
    }).compile();

    const service = moduleRef.get(OrdersService);
    await expect(
      service.createOrder(
        'u1',
        { shippingAddress: { line1: '123 Main' }, items: [{ variantId: 'v1', quantity: 5 }] },
        'idem-oversell',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('verifies HMAC-SHA256 webhook signatures securely', async () => {
    const secret = 'whsec_test_secret';
    const moduleRef = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: getRepositoryToken(Payment), useValue: {} },
        { provide: getRepositoryToken(Order), useValue: {} },
        { provide: getRepositoryToken(Refund), useValue: {} },
        { provide: DataSource, useValue: {} },
        { provide: ConfigService, useValue: { get: jest.fn(() => secret) } },
        { provide: NotificationsService, useValue: {} },
        { provide: AuditLogsService, useValue: {} },
      ],
    }).compile();

    const paymentsService = moduleRef.get(PaymentsService);
    const payload = { providerPaymentId: 'pi_123', eventType: 'payment.succeeded' as const };
    const validSig = createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');

    expect(paymentsService.verifyWebhookSignature(payload, `sha256=${validSig}`)).toBe(true);
    expect(paymentsService.verifyWebhookSignature(payload, 'sha256=tampered')).toBe(false);
  });
});
