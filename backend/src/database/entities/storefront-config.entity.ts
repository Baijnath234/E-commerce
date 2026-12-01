import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from './base.entity';
import { StorefrontSection } from './storefront-section.entity';

export enum StorefrontConfigStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
}

export interface StorefrontBrandingConfig {
  siteName: string;
  tagline: string;
  logoUrl: string | null;
  darkLogoUrl: string | null;
  faviconUrl: string | null;
}

export interface StorefrontColorPalette {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  textPrimary: string;
  textSecondary: string;
}

export interface StorefrontThemeConfig {
  defaultMode: 'light' | 'dark' | 'system';
  allowThemeToggle: boolean;
  fontFamilyHeading: string;
  fontFamilyBody: string;
  lightPalette: StorefrontColorPalette;
  darkPalette: StorefrontColorPalette;
}

export interface StorefrontNavItem {
  id: string;
  label: string;
  url: string;
  openInNewTab: boolean;
  isVisible: boolean;
  sortOrder: number;
}

export interface StorefrontHeaderConfig {
  announcementEnabled: boolean;
  announcementText: string;
  announcementBgColor: string;
  announcementTextColor: string;
  showSearch: boolean;
  showAccount: boolean;
  navigationLinks: StorefrontNavItem[];
}

export interface StorefrontFooterColumn {
  id: string;
  title: string;
  links: Array<{ label: string; url: string }>;
}

export interface StorefrontFooterConfig {
  aboutText: string;
  copyrightText: string;
  newsletterEnabled: boolean;
  newsletterTitle: string;
  columns: StorefrontFooterColumn[];
  socialLinks: Array<{ platform: string; url: string }>;
}

@Entity('storefront_configs')
export class StorefrontConfig extends BaseEntity {
  @Index({ unique: true })
  @Column({
    type: 'enum',
    enum: StorefrontConfigStatus,
  })
  status!: StorefrontConfigStatus;

  @Column({ type: 'int', default: 1 })
  version!: number;

  @Column({ type: 'jsonb' })
  branding!: StorefrontBrandingConfig;

  @Column({ type: 'jsonb' })
  theme!: StorefrontThemeConfig;

  @Column({ type: 'jsonb' })
  header!: StorefrontHeaderConfig;

  @Column({ type: 'jsonb' })
  footer!: StorefrontFooterConfig;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;

  @Column({ name: 'updated_by_user_id', type: 'uuid', nullable: true })
  updatedByUserId!: string | null;

  @OneToMany(() => StorefrontSection, (section) => section.config, { cascade: true })
  sections!: StorefrontSection[];
}
