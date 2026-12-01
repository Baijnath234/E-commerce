import { Check, Column, Entity, Index, JoinColumn, OneToMany, OneToOne } from 'typeorm';
import { BaseEntity } from './base.entity';
import { ProductVariant } from './product-variant.entity';
import { InventoryMovement } from './inventory-movement.entity';

@Entity('inventory')
@Check('"quantity_on_hand" >= 0')
@Check('"quantity_reserved" >= 0')
@Check('"low_stock_threshold" >= 0')
export class Inventory extends BaseEntity {
  @Index({ unique: true })
  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'quantity_on_hand', type: 'int', default: 0 })
  quantityOnHand!: number;

  @Column({ name: 'quantity_reserved', type: 'int', default: 0 })
  quantityReserved!: number;

  @Column({ name: 'low_stock_threshold', type: 'int', default: 10 })
  lowStockThreshold!: number;

  @Column({ name: 'warehouse_location', type: 'varchar', length: 100, nullable: true })
  warehouseLocation!: string | null;

  @OneToOne(() => ProductVariant, (variant) => variant.inventory, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'variant_id' })
  variant!: ProductVariant;

  @OneToMany(() => InventoryMovement, (movement) => movement.inventory)
  movements!: InventoryMovement[];

  get availableQuantity(): number {
    return Math.max(0, this.quantityOnHand - this.quantityReserved);
  }
}
