import { Check, Column, Entity, Index, OneToMany } from 'typeorm';
import { SoftDeleteBaseEntity } from './base.entity';
import { CouponUsage } from './coupon-usage.entity';

export enum CouponDiscountType {
  PERCENTAGE = 'percentage',
  FIXED = 'fixed',
}

@Entity('coupons')
@Check('"discount_value" > 0')
export class Coupon extends SoftDeleteBaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  code!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description!: string | null;

  @Column({
    name: 'discount_type',
    type: 'enum',
    enum: CouponDiscountType,
  })
  discountType!: CouponDiscountType;

  @Column({ name: 'discount_value', type: 'numeric', precision: 12, scale: 2 })
  discountValue!: string;

  @Column({ name: 'min_order_amount', type: 'numeric', precision: 12, scale: 2, nullable: true })
  minOrderAmount!: string | null;

  @Column({ name: 'max_discount_amount', type: 'numeric', precision: 12, scale: 2, nullable: true })
  maxDiscountAmount!: string | null;

  @Column({ name: 'usage_limit', type: 'int', nullable: true })
  usageLimit!: number | null;

  @Column({ name: 'usage_limit_per_user', type: 'int', nullable: true })
  usageLimitPerUser!: number | null;

  @Column({ name: 'usage_count', type: 'int', default: 0 })
  usageCount!: number;

  @Column({ name: 'starts_at', type: 'timestamptz', nullable: true })
  startsAt!: Date | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => CouponUsage, (usage) => usage.coupon)
  usages!: CouponUsage[];
}
