import { Column, Entity, Index, OneToMany } from 'typeorm';
import { SoftDeleteBaseEntity } from './base.entity';
import { Product } from './product.entity';

@Entity('brands')
export class Brand extends SoftDeleteBaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 140 })
  slug!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'logo_url', type: 'varchar', length: 500, nullable: true })
  logoUrl!: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => Product, (product) => product.brand)
  products!: Product[];
}
