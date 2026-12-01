import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('storefront_pages')
export class StorefrontPage extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 140 })
  slug!: string;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'text' })
  content!: string;

  @Column({ name: 'page_type', type: 'varchar', length: 40, default: 'standard' })
  pageType!: 'standard' | 'contact';

  @Column({ name: 'meta_title', type: 'varchar', length: 160, nullable: true })
  metaTitle!: string | null;

  @Column({ name: 'meta_description', type: 'varchar', length: 320, nullable: true })
  metaDescription!: string | null;

  @Column({ name: 'is_published', type: 'boolean', default: true })
  isPublished!: boolean;

  @Column({ name: 'show_in_footer', type: 'boolean', default: true })
  showInFooter!: boolean;

  @Column({ name: 'updated_by_user_id', type: 'uuid', nullable: true })
  updatedByUserId!: string | null;
}
