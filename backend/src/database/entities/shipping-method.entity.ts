import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from './base.entity';
import { ShippingZone } from './shipping-zone.entity';

@Entity('shipping_methods')
@Check('"rate" >= 0')
export class ShippingMethod extends BaseEntity {
  @Index()
  @Column({ name: 'zone_id', type: 'uuid' })
  zoneId!: string;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 80 })
  carrier!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  rate!: string;

  @Column({
    name: 'free_shipping_threshold',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  freeShippingThreshold!: string | null;

  @Column({ name: 'estimated_days_min', type: 'int', default: 2 })
  estimatedDaysMin!: number;

  @Column({ name: 'estimated_days_max', type: 'int', default: 5 })
  estimatedDaysMax!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @ManyToOne(() => ShippingZone, (zone) => zone.methods, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'zone_id' })
  zone!: ShippingZone;
}
