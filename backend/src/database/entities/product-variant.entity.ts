import { Check, Column, Entity, Index, JoinColumn, ManyToOne, OneToOne } from 'typeorm';
import { SoftDeleteBaseEntity } from './base.entity';
import { Product } from './product.entity';
import { Inventory } from './inventory.entity';

@Entity('product_variants')
@Check('"price" >= 0')
@Check('"compare_at_price" IS NULL OR "compare_at_price" >= 0')
export class ProductVariant extends SoftDeleteBaseEntity {
  @Index()
  @Column({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 80 })
  sku!: string;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  price!: string;

  @Column({ name: 'compare_at_price', type: 'numeric', precision: 12, scale: 2, nullable: true })
  compareAtPrice!: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  size!: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  color!: string | null;

  @Column({ name: 'weight_grams', type: 'int', nullable: true })
  weightGrams!: number | null;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  options!: Record<string, string>;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @ManyToOne(() => Product, (product) => product.variants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product!: Product;

  @OneToOne(() => Inventory, (inventory) => inventory.variant, { cascade: true })
  inventory!: Inventory;
}
