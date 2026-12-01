import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { RefreshToken, Role, User, UserRole, UserStatus } from '@/database/entities';
import { RedisService } from '@/common/redis/redis.module';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Reflector } from '@nestjs/core';

describe('AuthService & RBAC Security', () => {
  let authService: AuthService;
  const mockUsersRepo = {
    findOne: jest.fn(),
    create: jest.fn((v) => ({ id: 'u1', ...v })),
    save: jest.fn(async (v) => v),
    update: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const mockRolesRepo = {
    findOne: jest.fn(async () => ({ id: 'r1', name: 'customer' })),
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => v),
  };
  const mockUserRolesRepo = {
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => v),
  };
  const mockRefreshRepo = {
    findOne: jest.fn(),
    create: jest.fn((v) => ({ id: 'rt1', ...v })),
    save: jest.fn(async (v) => v),
    update: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      execute: jest.fn(),
    })),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: mockUsersRepo },
        { provide: getRepositoryToken(Role), useValue: mockRolesRepo },
        { provide: getRepositoryToken(UserRole), useValue: mockUserRolesRepo },
        { provide: getRepositoryToken(RefreshToken), useValue: mockRefreshRepo },
        {
          provide: JwtService,
          useValue: { signAsync: jest.fn(async () => 'signed.jwt.token') },
        },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: jest.fn(() => 'test-secret'),
            get: jest.fn((_k: string, d?: string) => d || 'test'),
          },
        },
        {
          provide: RedisService,
          useValue: { blacklistAccessToken: jest.fn(), isAccessTokenBlacklisted: jest.fn() },
        },
        {
          provide: AuditLogsService,
          useValue: { record: jest.fn() },
        },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
  });

  it('hashes passwords with argon2id and rejects invalid login', async () => {
    const hash = await argon2.hash('StrongPass123!', { type: argon2.argon2id });
    mockUsersRepo.createQueryBuilder.mockReturnValue({
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 'u1',
        email: 'user@example.com',
        passwordHash: hash,
        status: UserStatus.ACTIVE,
      }),
    });

    await expect(
      authService.login({ email: 'user@example.com', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('revokes entire token family on refresh token reuse attack', async () => {
    mockRefreshRepo.findOne.mockResolvedValue({
      id: 'rt-old',
      userId: 'u1',
      familyId: 'fam-1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    });

    await expect(authService.refresh('replayed-token')).rejects.toThrow(UnauthorizedException);
    expect(mockRefreshRepo.createQueryBuilder).toHaveBeenCalled();
  });

  it('enforces RBAC permissions via PermissionsGuard', () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(undefined)
        .mockReturnValueOnce(['products:write']),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { id: 'u1', roles: ['customer'], permissions: [] },
        }),
      }),
    } as never;

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
