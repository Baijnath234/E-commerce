import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  StorefrontConfig,
  StorefrontConfigStatus,
  StorefrontPage,
  StorefrontSection,
  StorefrontSectionType,
} from '@/database/entities';
import { RedisService } from '@/common/redis/redis.module';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';
import { StorefrontService } from './storefront.module';
import {
  DEFAULT_BRANDING,
  DEFAULT_FOOTER,
  DEFAULT_HEADER,
  DEFAULT_THEME,
} from './storefront-defaults';

describe('StorefrontService (CMS)', () => {
  const draftConfig = {
    id: 'cfg-draft',
    status: StorefrontConfigStatus.DRAFT,
    version: 1,
    branding: { ...DEFAULT_BRANDING, siteName: 'CUSTOM BRAND' },
    theme: DEFAULT_THEME,
    header: DEFAULT_HEADER,
    footer: DEFAULT_FOOTER,
  };

  const draftSections = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      configId: 'cfg-draft',
      type: StorefrontSectionType.HERO,
      title: 'Dynamic Hero',
      isVisible: true,
      sortOrder: 0,
      settings: {},
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      configId: 'cfg-draft',
      type: StorefrontSectionType.BANNER,
      title: 'Promo Banner',
      isVisible: true,
      sortOrder: 1,
      settings: {},
    },
  ];

  let service: StorefrontService;
  const mockRedis = {
    getJson: jest.fn().mockResolvedValue(null),
    setJson: jest.fn().mockResolvedValue(undefined),
    delByPrefix: jest.fn().mockResolvedValue(undefined),
  };
  const mockAudit = { record: jest.fn().mockResolvedValue(undefined) };
  const mockTxManager = {
    findOne: jest.fn(),
    create: jest.fn((_entity, v) => v),
    save: jest.fn(async (_entity, v) => ({ id: 'cfg-pub', ...v })),
    delete: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        StorefrontService,
        {
          provide: getRepositoryToken(StorefrontConfig),
          useValue: {
            findOne: jest.fn(async ({ where }: { where: { status: StorefrontConfigStatus } }) =>
              where.status === StorefrontConfigStatus.DRAFT
                ? draftConfig
                : {
                    ...draftConfig,
                    id: 'cfg-pub',
                    status: StorefrontConfigStatus.PUBLISHED,
                    version: 2,
                  },
            ),
            save: jest.fn(async (v) => v),
          },
        },
        {
          provide: getRepositoryToken(StorefrontSection),
          useValue: {
            find: jest.fn(async () => draftSections),
          },
        },
        {
          provide: getRepositoryToken(StorefrontPage),
          useValue: {
            count: jest.fn(async () => 1),
            find: jest.fn(async () => [{ id: 'pg-1', slug: 'privacy', title: 'Privacy Policy' }]),
            findOne: jest.fn(async () => ({
              id: 'pg-1',
              slug: 'privacy',
              title: 'Privacy Policy',
              content: 'Body',
              isPublished: true,
            })),
          },
        },
        {
          provide: DataSource,
          useValue: {
            transaction: jest.fn(async (cb) => cb(mockTxManager)),
          },
        },
        { provide: RedisService, useValue: mockRedis },
        { provide: AuditLogsService, useValue: mockAudit },
      ],
    }).compile();

    service = moduleRef.get(StorefrontService);
  });

  it('rejects section reorder with unknown section ID', async () => {
    await expect(
      service.reorderSections({ sectionIds: ['99999999-9999-4999-8999-999999999999'] }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('reorders valid sections atomically and records audit log', async () => {
    await service.reorderSections(
      {
        sectionIds: [
          '22222222-2222-4222-8222-222222222222',
          '11111111-1111-4111-8111-111111111111',
        ],
      },
      'admin-1',
    );

    expect(mockTxManager.update).toHaveBeenCalledTimes(2);
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'storefront.sections_reorder' }),
    );
  });

  it('publishes draft to live, invalidates storefront Redis cache, and caches published payload', async () => {
    mockTxManager.findOne.mockResolvedValue({
      id: 'cfg-pub',
      status: StorefrontConfigStatus.PUBLISHED,
      version: 1,
    });

    const published = (await service.publishDraft('admin-1')) as { branding: { siteName: string } };
    expect(mockRedis.delByPrefix).toHaveBeenCalledWith('storefront:');
    expect(mockRedis.setJson).toHaveBeenCalledWith(
      'storefront:published',
      expect.objectContaining({ branding: expect.objectContaining({ siteName: 'CUSTOM BRAND' }) }),
      300,
    );
    expect(published.branding.siteName).toBe('CUSTOM BRAND');
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'storefront.publish' }),
    );
  });
});
