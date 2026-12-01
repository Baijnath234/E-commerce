import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Inventory } from './inventory.entity';

export enum InventoryMovementType {
  RESTOCK = 'restock',
  SALE = 'sale',
  RESERVATION = 'reservation',
  RELEASE = 'release',
  ADJUSTMENT = 'adjustment',
  RETURN = 'return',
}

@Entity('inventory_movements')
export class InventoryMovement extends BaseEntity {
  @Index()
  @Column({ name: 'inventory_id', type: 'uuid' })
  inventoryId!: string;

  @Column({
    type: 'enum',
    enum: InventoryMovementType,
  })
  type!: InventoryMovementType;

  @Column({ name: 'quantity_delta', type: 'int' })
  quantityDelta!: number;

  @Column({ name: 'quantity_after', type: 'int' })
  quantityAfter!: number;

  @Column({ name: 'reference_type', type: 'varchar', length: 50, nullable: true })
  referenceType!: string | null;

  @Column({ name: 'reference_id', type: 'uuid', nullable: true })
  referenceId!: string | null;

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason!: string | null;

  @ManyToOne(() => Inventory, (inventory) => inventory.movements, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'inventory_id' })
  inventory!: Inventory;
}
