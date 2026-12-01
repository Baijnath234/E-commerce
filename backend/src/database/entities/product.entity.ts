import { Check, Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { SoftDeleteBaseEntity } from './base.entity';
import { Brand } from './brand.entity';
import { ProductCategory } from './product-category.entity';
import { ProductVariant } from './product-variant.entity';
import { ProductImage } from './product-image.entity';
import { Review } from './review.entity';

export enum ProductStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  ARCHIVED = 'archived',
}

@Entity('products')
@Check('"base_price" >= 0')
@Check('"compare_at_price" IS NULL OR "compare_at_price" >= 0')
export class Product extends SoftDeleteBaseEntity {
  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 220 })
  slug!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 80 })
  sku!: string;

  @Column({ name: 'short_description', type: 'varchar', length: 500, nullable: true })
  shortDescription!: string | null;

  @Column({ type: 'text' })
  description!: string;

  @Column({ name: 'base_price', type: 'numeric', precision: 12, scale: 2 })
  basePrice!: string;

  @Column({ name: 'compare_at_price', type: 'numeric', precision: 12, scale: 2, nullable: true })
  compareAtPrice!: string | null;

  @Index()
  @Column({ name: 'brand_id', type: 'uuid', nullable: true })
  brandId!: string | null;

  @Column({
    type: 'enum',
    enum: ProductStatus,
    default: ProductStatus.ACTIVE,
  })
  status!: ProductStatus;

  @Column({ name: 'is_featured', type: 'boolean', default: false })
  isFeatured!: boolean;

  @Column({ name: 'is_trending', type: 'boolean', default: false })
  isTrending!: boolean;

  @Column({ name: 'sales_count', type: 'int', default: 0 })
  salesCount!: number;

  @Column({ name: 'rating_avg', type: 'numeric', precision: 3, scale: 2, default: '0.00' })
  ratingAvg!: string;

  @Column({ name: 'review_count', type: 'int', default: 0 })
  reviewCount!: number;

  @Column({ name: 'meta_title', type: 'varchar', length: 160, nullable: true })
  metaTitle!: string | null;

  @Column({ name: 'meta_description', type: 'varchar', length: 320, nullable: true })
  metaDescription!: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  attributes!: Record<string, unknown>;

  @ManyToOne(() => Brand, (brand) => brand.products, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_id' })
  brand!: Brand | null;

  @OneToMany(() => ProductCategory, (pc) => pc.product, { cascade: true })
  productCategories!: ProductCategory[];

  @OneToMany(() => ProductVariant, (variant) => variant.product, { cascade: true })
  variants!: ProductVariant[];

  @OneToMany(() => ProductImage, (image) => image.product, { cascade: true })
  images!: ProductImage[];

  @OneToMany(() => Review, (review) => review.product)
  reviews!: Review[];
}
