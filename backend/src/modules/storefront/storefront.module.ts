import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import {
  StorefrontConfig,
  StorefrontConfigStatus,
  StorefrontPage,
  StorefrontSection,
  StorefrontSectionType,
} from '@/database/entities';
import { CurrentUser, Public, RequirePermissions } from '@/common/decorators/auth.decorators';
import { RedisService } from '@/common/redis/redis.module';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';
import {
  DEFAULT_BRANDING,
  DEFAULT_FOOTER,
  DEFAULT_HEADER,
  DEFAULT_SECTIONS,
  DEFAULT_STATIC_PAGES,
  DEFAULT_THEME,
} from './storefront-defaults';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{3,8}$/;

class BrandingDto {
  @IsString()
  siteName!: string;

  @IsString()
  tagline!: string;

  @IsOptional()
  @IsString()
  logoUrl!: string | null;

  @IsOptional()
  @IsString()
  darkLogoUrl!: string | null;

  @IsOptional()
  @IsString()
  faviconUrl!: string | null;
}

class PaletteDto {
  @Matches(HEX_COLOR_REGEX)
  primary!: string;

  @Matches(HEX_COLOR_REGEX)
  accent!: string;

  @Matches(HEX_COLOR_REGEX)
  background!: string;

  @Matches(HEX_COLOR_REGEX)
  surface!: string;

  @Matches(HEX_COLOR_REGEX)
  textPrimary!: string;

  @Matches(HEX_COLOR_REGEX)
  textSecondary!: string;
}

class ThemeDto {
  @IsIn(['light', 'dark', 'system'])
  defaultMode!: 'light' | 'dark' | 'system';

  @IsBoolean()
  allowThemeToggle!: boolean;

  @IsString()
  fontFamilyHeading!: string;

  @IsString()
  fontFamilyBody!: string;

  @ValidateNested()
  @Type(() => PaletteDto)
  lightPalette!: PaletteDto;

  @ValidateNested()
  @Type(() => PaletteDto)
  darkPalette!: PaletteDto;
}

class NavLinkDto {
  @IsString()
  id!: string;

  @IsString()
  label!: string;

  @IsString()
  url!: string;

  @IsBoolean()
  openInNewTab!: boolean;

  @IsBoolean()
  isVisible!: boolean;

  @IsInt()
  @Min(0)
  sortOrder!: number;
}

class HeaderDto {
  @IsBoolean()
  announcementEnabled!: boolean;

  @IsString()
  announcementText!: string;

  @Matches(HEX_COLOR_REGEX)
  announcementBgColor!: string;

  @Matches(HEX_COLOR_REGEX)
  announcementTextColor!: string;

  @IsBoolean()
  showSearch!: boolean;

  @IsBoolean()
  showAccount!: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NavLinkDto)
  navigationLinks!: NavLinkDto[];
}

class FooterLinkDto {
  @IsString()
  label!: string;

  @IsString()
  url!: string;
}

class FooterColumnDto {
  @IsString()
  id!: string;

  @IsString()
  title!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FooterLinkDto)
  links!: FooterLinkDto[];
}

class SocialLinkDto {
  @IsString()
  platform!: string;

  @IsString()
  url!: string;
}

class FooterDto {
  @IsString()
  aboutText!: string;

  @IsString()
  copyrightText!: string;

  @IsBoolean()
  newsletterEnabled!: boolean;

  @IsString()
  newsletterTitle!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FooterColumnDto)
  columns!: FooterColumnDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SocialLinkDto)
  socialLinks!: SocialLinkDto[];
}

export class UpdateDraftConfigDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => BrandingDto)
  branding?: BrandingDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ThemeDto)
  theme?: ThemeDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => HeaderDto)
  header?: HeaderDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => FooterDto)
  footer?: FooterDto;
}

export class CreateSectionDto {
  @IsEnum(StorefrontSectionType)
  type!: StorefrontSectionType;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  subtitle?: string | null;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsObject()
  settings!: Record<string, unknown>;
}

export class UpdateSectionDto {
  @IsOptional()
  @IsEnum(StorefrontSectionType)
  type?: StorefrontSectionType;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  subtitle?: string | null;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}

export class ReorderSectionsDto {
  @IsArray()
  @IsUUID('4', { each: true })
  sectionIds!: string[];
}

export class UpsertPageDto {
  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug may only contain lowercase letters, numbers, and hyphens',
  })
  slug!: string;

  @IsString()
  title!: string;

  @IsString()
  content!: string;

  @IsOptional()
  @IsIn(['standard', 'contact'])
  pageType?: 'standard' | 'contact';

  @IsOptional()
  @IsString()
  metaTitle?: string | null;

  @IsOptional()
  @IsString()
  metaDescription?: string | null;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsBoolean()
  showInFooter?: boolean;
}

const CACHE_KEY_PUBLISHED = 'storefront:published';
const CACHE_KEY_PAGE_PREFIX = 'storefront:page:';

@Injectable()
export class StorefrontService {
  constructor(
    @InjectRepository(StorefrontConfig)
    private readonly configRepo: Repository<StorefrontConfig>,
    @InjectRepository(StorefrontSection)
    private readonly sectionRepo: Repository<StorefrontSection>,
    @InjectRepository(StorefrontPage)
    private readonly pageRepo: Repository<StorefrontPage>,
    private readonly dataSource: DataSource,
    private readonly redis: RedisService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private async ensureConfig(status: StorefrontConfigStatus): Promise<StorefrontConfig> {
    let config = await this.configRepo.findOne({ where: { status } });
    if (!config) {
      config = await this.dataSource.transaction(async (manager) => {
        const created = await manager.save(
          StorefrontConfig,
          manager.create(StorefrontConfig, {
            status,
            version: 1,
            branding: DEFAULT_BRANDING,
            theme: DEFAULT_THEME,
            header: DEFAULT_HEADER,
            footer: DEFAULT_FOOTER,
            publishedAt: status === StorefrontConfigStatus.PUBLISHED ? new Date() : null,
          }),
        );
        await manager.save(
          StorefrontSection,
          DEFAULT_SECTIONS.map((s) =>
            manager.create(StorefrontSection, {
              configId: created.id,
              type: s.type,
              title: s.title,
              subtitle: s.subtitle,
              isVisible: s.isVisible,
              sortOrder: s.sortOrder,
              settings: s.settings,
            }),
          ),
        );
        return created;
      });
    }

    const sections = await this.sectionRepo.find({
      where: { configId: config.id },
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
    });
    config.sections = sections;
    return config;
  }

  private async ensureDefaultPagesIfEmpty(): Promise<void> {
    const count = await this.pageRepo.count();
    if (count === 0) {
      await this.pageRepo.save(DEFAULT_STATIC_PAGES.map((p) => this.pageRepo.create(p)));
    }
  }

  async getPublishedPayload() {
    const cached = await this.redis.getJson(CACHE_KEY_PUBLISHED);
    if (cached) return cached;

    await this.ensureDefaultPagesIfEmpty();
    const config = await this.ensureConfig(StorefrontConfigStatus.PUBLISHED);
    const footerPages = await this.pageRepo.find({
      where: { isPublished: true, showInFooter: true },
      select: ['id', 'slug', 'title', 'pageType'],
      order: { title: 'ASC' },
    });

    const payload = {
      id: config.id,
      status: config.status,
      version: config.version,
      publishedAt: config.publishedAt,
      branding: config.branding,
      theme: config.theme,
      header: config.header,
      footer: config.footer,
      sections: config.sections.filter((s) => s.isVisible),
      pages: footerPages,
    };

    await this.redis.setJson(CACHE_KEY_PUBLISHED, payload, 300);
    return payload;
  }

  async getDraftPayload() {
    await this.ensureDefaultPagesIfEmpty();
    const config = await this.ensureConfig(StorefrontConfigStatus.DRAFT);
    const published = await this.configRepo.findOne({
      where: { status: StorefrontConfigStatus.PUBLISHED },
      select: ['id', 'version', 'publishedAt'],
    });
    const footerPages = await this.pageRepo.find({
      where: { isPublished: true, showInFooter: true },
      select: ['id', 'slug', 'title', 'pageType'],
      order: { title: 'ASC' },
    });

    return {
      ...config,
      publishedVersion: published?.version ?? null,
      lastPublishedAt: published?.publishedAt ?? null,
      pages: footerPages,
    };
  }

  async getPreviewPayload() {
    const draft = await this.getDraftPayload();
    return {
      ...draft,
      sections: draft.sections.filter((s) => s.isVisible),
    };
  }

  async updateDraftConfig(dto: UpdateDraftConfigDto, actorUserId: string) {
    const draft = await this.ensureConfig(StorefrontConfigStatus.DRAFT);
    if (dto.branding) draft.branding = dto.branding;
    if (dto.theme) draft.theme = dto.theme;
    if (dto.header) draft.header = dto.header;
    if (dto.footer) draft.footer = dto.footer;
    draft.updatedByUserId = actorUserId;

    await this.configRepo.save(draft);

    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.draft_update',
      resource: 'storefront_configs',
      resourceId: draft.id,
      changes: { keys: Object.keys(dto) },
    });

    return this.getDraftPayload();
  }

  async createSection(dto: CreateSectionDto, actorUserId: string) {
    const draft = await this.ensureConfig(StorefrontConfigStatus.DRAFT);
    const maxOrder = draft.sections.reduce((m, s) => Math.max(m, s.sortOrder), -1);

    const created = await this.sectionRepo.save(
      this.sectionRepo.create({
        configId: draft.id,
        type: dto.type,
        title: dto.title,
        subtitle: dto.subtitle ?? null,
        isVisible: dto.isVisible ?? true,
        sortOrder: dto.sortOrder ?? maxOrder + 1,
        settings: dto.settings ?? {},
      }),
    );

    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.section_create',
      resource: 'storefront_sections',
      resourceId: created.id,
      changes: { type: created.type, title: created.title },
    });

    return created;
  }

  async updateSection(id: string, dto: UpdateSectionDto, actorUserId: string) {
    const draft = await this.ensureConfig(StorefrontConfigStatus.DRAFT);
    const section = await this.sectionRepo.findOne({ where: { id, configId: draft.id } });
    if (!section) throw new NotFoundException('Storefront section not found');

    Object.assign(section, {
      type: dto.type ?? section.type,
      title: dto.title ?? section.title,
      subtitle: dto.subtitle !== undefined ? dto.subtitle : section.subtitle,
      isVisible: dto.isVisible !== undefined ? dto.isVisible : section.isVisible,
      sortOrder: dto.sortOrder !== undefined ? dto.sortOrder : section.sortOrder,
      settings: dto.settings ?? section.settings,
    });

    const saved = await this.sectionRepo.save(section);
    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.section_update',
      resource: 'storefront_sections',
      resourceId: id,
    });
    return saved;
  }

  async reorderSections(dto: ReorderSectionsDto, actorUserId: string) {
    const draft = await this.ensureConfig(StorefrontConfigStatus.DRAFT);
    const existingIds = new Set(draft.sections.map((s) => s.id));
    for (const id of dto.sectionIds) {
      if (!existingIds.has(id)) {
        throw new BadRequestException(`Section ${id} does not belong to draft configuration`);
      }
    }

    await this.dataSource.transaction(async (manager) => {
      for (let idx = 0; idx < dto.sectionIds.length; idx++) {
        await manager.update(
          StorefrontSection,
          { id: dto.sectionIds[idx], configId: draft.id },
          { sortOrder: idx },
        );
      }
    });

    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.sections_reorder',
      resource: 'storefront_sections',
      changes: { order: dto.sectionIds },
    });

    return this.getDraftPayload();
  }

  async deleteSection(id: string, actorUserId: string) {
    const draft = await this.ensureConfig(StorefrontConfigStatus.DRAFT);
    const res = await this.sectionRepo.delete({ id, configId: draft.id });
    if (!res.affected) throw new NotFoundException('Storefront section not found');

    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.section_delete',
      resource: 'storefront_sections',
      resourceId: id,
    });
    return { deleted: true };
  }

  async publishDraft(actorUserId: string) {
    const draft = await this.ensureConfig(StorefrontConfigStatus.DRAFT);

    const published = await this.dataSource.transaction(async (manager) => {
      let pub = await manager.findOne(StorefrontConfig, {
        where: { status: StorefrontConfigStatus.PUBLISHED },
      });
      const now = new Date();

      if (!pub) {
        pub = manager.create(StorefrontConfig, {
          status: StorefrontConfigStatus.PUBLISHED,
          version: 1,
          branding: draft.branding,
          theme: draft.theme,
          header: draft.header,
          footer: draft.footer,
          publishedAt: now,
          updatedByUserId: actorUserId,
        });
      } else {
        pub.version += 1;
        pub.branding = draft.branding;
        pub.theme = draft.theme;
        pub.header = draft.header;
        pub.footer = draft.footer;
        pub.publishedAt = now;
        pub.updatedByUserId = actorUserId;
      }

      const savedPub = await manager.save(StorefrontConfig, pub);
      await manager.delete(StorefrontSection, { configId: savedPub.id });
      if (draft.sections.length > 0) {
        await manager.save(
          StorefrontSection,
          draft.sections.map((s) =>
            manager.create(StorefrontSection, {
              configId: savedPub.id,
              type: s.type,
              title: s.title,
              subtitle: s.subtitle,
              isVisible: s.isVisible,
              sortOrder: s.sortOrder,
              settings: s.settings,
            }),
          ),
        );
      }
      return savedPub;
    });

    await this.redis.delByPrefix('storefront:');
    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.publish',
      resource: 'storefront_configs',
      resourceId: published.id,
      changes: { version: published.version },
    });

    return this.getPublishedPayload();
  }

  async listAllPages() {
    await this.ensureDefaultPagesIfEmpty();
    return this.pageRepo.find({ order: { title: 'ASC' } });
  }

  async getPublishedPageBySlug(slug: string) {
    const cacheKey = `${CACHE_KEY_PAGE_PREFIX}${slug}`;
    const cached = await this.redis.getJson<StorefrontPage>(cacheKey);
    if (cached) return cached;

    await this.ensureDefaultPagesIfEmpty();
    const page = await this.pageRepo.findOne({ where: { slug, isPublished: true } });
    if (!page) throw new NotFoundException('Page not found');
    await this.redis.setJson(cacheKey, page, 300);
    return page;
  }

  async createPage(dto: UpsertPageDto, actorUserId: string) {
    const page = await this.pageRepo.save(
      this.pageRepo.create({
        ...dto,
        slug: dto.slug.trim().toLowerCase(),
        updatedByUserId: actorUserId,
      }),
    );
    await this.redis.delByPrefix('storefront:');
    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.page_create',
      resource: 'storefront_pages',
      resourceId: page.id,
      changes: { slug: page.slug },
    });
    return page;
  }

  async updatePage(id: string, dto: Partial<UpsertPageDto>, actorUserId: string) {
    const page = await this.pageRepo.findOne({ where: { id } });
    if (!page) throw new NotFoundException('Page not found');

    Object.assign(page, {
      ...dto,
      slug: dto.slug ? dto.slug.trim().toLowerCase() : page.slug,
      updatedByUserId: actorUserId,
    });
    const saved = await this.pageRepo.save(page);
    await this.redis.delByPrefix('storefront:');
    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.page_update',
      resource: 'storefront_pages',
      resourceId: id,
      changes: { slug: saved.slug },
    });
    return saved;
  }

  async deletePage(id: string, actorUserId: string) {
    const res = await this.pageRepo.delete(id);
    if (!res.affected) throw new NotFoundException('Page not found');
    await this.redis.delByPrefix('storefront:');
    await this.auditLogs.record({
      actorUserId,
      action: 'storefront.page_delete',
      resource: 'storefront_pages',
      resourceId: id,
    });
    return { deleted: true };
  }
}

@ApiTags('Storefront CMS')
@Controller({ path: 'storefront', version: '1' })
export class StorefrontController {
  constructor(private readonly service: StorefrontService) {}

  @Public()
  @Get('published')
  @ApiOperation({
    summary: 'Get published storefront configuration, visible sections, and footer pages',
  })
  getPublished() {
    return this.service.getPublishedPayload();
  }

  @Public()
  @Get('pages/:slug')
  @ApiOperation({ summary: 'Get a published static storefront page by slug' })
  getPageBySlug(@Param('slug') slug: string) {
    return this.service.getPublishedPageBySlug(slug);
  }

  @ApiBearerAuth()
  @Get('admin/draft')
  @RequirePermissions('storefront:read')
  getDraft() {
    return this.service.getDraftPayload();
  }

  @ApiBearerAuth()
  @Get('admin/preview')
  @RequirePermissions('storefront:read')
  getPreview() {
    return this.service.getPreviewPayload();
  }

  @ApiBearerAuth()
  @Put('admin/draft')
  @RequirePermissions('storefront:write')
  updateDraft(@Body() dto: UpdateDraftConfigDto, @CurrentUser('id') actorId: string) {
    return this.service.updateDraftConfig(dto, actorId);
  }

  @ApiBearerAuth()
  @Post('admin/sections')
  @RequirePermissions('storefront:write')
  createSection(@Body() dto: CreateSectionDto, @CurrentUser('id') actorId: string) {
    return this.service.createSection(dto, actorId);
  }

  @ApiBearerAuth()
  @Patch('admin/sections/reorder')
  @RequirePermissions('storefront:write')
  reorderSections(@Body() dto: ReorderSectionsDto, @CurrentUser('id') actorId: string) {
    return this.service.reorderSections(dto, actorId);
  }

  @ApiBearerAuth()
  @Patch('admin/sections/:id')
  @RequirePermissions('storefront:write')
  updateSection(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSectionDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.updateSection(id, dto, actorId);
  }

  @ApiBearerAuth()
  @Delete('admin/sections/:id')
  @RequirePermissions('storefront:write')
  deleteSection(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') actorId: string) {
    return this.service.deleteSection(id, actorId);
  }

  @ApiBearerAuth()
  @Post('admin/publish')
  @RequirePermissions('storefront:write')
  publish(@CurrentUser('id') actorId: string) {
    return this.service.publishDraft(actorId);
  }

  @ApiBearerAuth()
  @Get('admin/pages')
  @RequirePermissions('storefront:read')
  listPages() {
    return this.service.listAllPages();
  }

  @ApiBearerAuth()
  @Post('admin/pages')
  @RequirePermissions('storefront:write')
  createPage(@Body() dto: UpsertPageDto, @CurrentUser('id') actorId: string) {
    return this.service.createPage(dto, actorId);
  }

  @ApiBearerAuth()
  @Patch('admin/pages/:id')
  @RequirePermissions('storefront:write')
  updatePage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Partial<UpsertPageDto>,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.updatePage(id, dto, actorId);
  }

  @ApiBearerAuth()
  @Delete('admin/pages/:id')
  @RequirePermissions('storefront:write')
  deletePage(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') actorId: string) {
    return this.service.deletePage(id, actorId);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([StorefrontConfig, StorefrontSection, StorefrontPage])],
  controllers: [StorefrontController],
  providers: [StorefrontService],
  exports: [StorefrontService],
})
export class StorefrontModule {}
