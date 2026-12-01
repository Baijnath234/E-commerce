import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('store_settings')
export class StoreSetting extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 100 })
  key!: string;

  @Column({ type: 'varchar', length: 60 })
  group!: string;

  @Column({ type: 'jsonb' })
  value!: unknown;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description!: string | null;
}
