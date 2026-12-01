import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from './base.entity';
import { StorefrontConfig } from './storefront-config.entity';

export enum StorefrontSectionType {
  HERO = 'hero',
  BANNER = 'banner',
  PROMOTIONAL = 'promotional',
  CATEGORIES = 'categories',
  PRODUCT_DISPLAY = 'product_display',
}

@Entity('storefront_sections')
export class StorefrontSection extends BaseEntity {
  @Index()
  @Column({ name: 'config_id', type: 'uuid' })
  configId!: string;

  @Column({
    type: 'enum',
    enum: StorefrontSectionType,
  })
  type!: StorefrontSectionType;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  subtitle!: string | null;

  @Column({ name: 'is_visible', type: 'boolean', default: true })
  isVisible!: boolean;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  settings!: Record<string, unknown>;

  @ManyToOne(() => StorefrontConfig, (config) => config.sections, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'config_id' })
  config!: StorefrontConfig;
}
