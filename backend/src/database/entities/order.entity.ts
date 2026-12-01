import { Check, Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { SoftDeleteBaseEntity } from './base.entity';
import { User } from './user.entity';
import { OrderItem } from './order-item.entity';
import { Payment } from './payment.entity';
import { Shipment } from './shipment.entity';

export enum OrderStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  PROCESSING = 'processing',
  SHIPPED = 'shipped',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
  RETURN_REQUESTED = 'return_requested',
  REFUNDED = 'refunded',
}

export enum OrderPaymentStatus {
  PENDING = 'pending',
  AUTHORIZED = 'authorized',
  PAID = 'paid',
  FAILED = 'failed',
  PARTIALLY_REFUNDED = 'partially_refunded',
  REFUNDED = 'refunded',
}

@Entity('orders')
@Check('"subtotal" >= 0')
@Check('"discount_total" >= 0')
@Check('"tax_total" >= 0')
@Check('"shipping_total" >= 0')
@Check('"grand_total" >= 0')
export class Order extends SoftDeleteBaseEntity {
  @Index({ unique: true })
  @Column({ name: 'order_number', type: 'varchar', length: 40 })
  orderNumber!: string;

  @Index({ unique: true })
  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey!: string;

  @Index()
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    default: OrderStatus.PENDING,
  })
  status!: OrderStatus;

  @Column({
    name: 'payment_status',
    type: 'enum',
    enum: OrderPaymentStatus,
    default: OrderPaymentStatus.PENDING,
  })
  paymentStatus!: OrderPaymentStatus;

  @Column({ type: 'varchar', length: 3, default: 'USD' })
  currency!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  subtotal!: string;

  @Column({ name: 'discount_total', type: 'numeric', precision: 12, scale: 2, default: '0.00' })
  discountTotal!: string;

  @Column({ name: 'tax_total', type: 'numeric', precision: 12, scale: 2, default: '0.00' })
  taxTotal!: string;

  @Column({ name: 'shipping_total', type: 'numeric', precision: 12, scale: 2, default: '0.00' })
  shippingTotal!: string;

  @Column({ name: 'grand_total', type: 'numeric', precision: 12, scale: 2 })
  grandTotal!: string;

  @Column({ name: 'coupon_code', type: 'varchar', length: 64, nullable: true })
  couponCode!: string | null;

  @Column({ name: 'shipping_method_id', type: 'uuid', nullable: true })
  shippingMethodId!: string | null;

  @Column({ name: 'shipping_address', type: 'jsonb' })
  shippingAddress!: Record<string, unknown>;

  @Column({ name: 'billing_address', type: 'jsonb' })
  billingAddress!: Record<string, unknown>;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'return_reason', type: 'text', nullable: true })
  returnReason!: string | null;

  @ManyToOne(() => User, (user) => user.orders, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items!: OrderItem[];

  @OneToMany(() => Payment, (payment) => payment.order)
  payments!: Payment[];

  @OneToMany(() => Shipment, (shipment) => shipment.order)
  shipments!: Shipment[];
}
