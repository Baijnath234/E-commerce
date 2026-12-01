import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from './base.entity';
import { ShippingMethod } from './shipping-method.entity';

@Entity('shipping_zones')
export class ShippingZone extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  countries!: string[];

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => ShippingMethod, (method) => method.zone)
  methods!: ShippingMethod[];
}
