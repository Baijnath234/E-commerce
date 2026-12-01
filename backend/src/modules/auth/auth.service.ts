import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { RefreshToken, Role, User, UserRole, UserStatus } from '@/database/entities';
import { RedisService } from '@/common/redis/redis.module';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Role) private readonly rolesRepo: Repository<Role>,
    @InjectRepository(UserRole) private readonly userRolesRepo: Repository<UserRole>,
    @InjectRepository(RefreshToken) private readonly refreshRepo: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private hashToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  private async loadUserAuthContext(userId: string) {
    const user = await this.usersRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.userRoles', 'ur')
      .leftJoinAndSelect('ur.role', 'r')
      .leftJoinAndSelect('r.rolePermissions', 'rp')
      .leftJoinAndSelect('rp.permission', 'p')
      .where('u.id = :userId', { userId })
      .getOne();

    if (!user) throw new UnauthorizedException('User not found');

    const roles = user.userRoles?.map((ur) => ur.role.name) ?? [];
    const permissionSet = new Set<string>();
    for (const ur of user.userRoles ?? []) {
      for (const rp of ur.role?.rolePermissions ?? []) {
        if (rp.permission?.code) permissionSet.add(rp.permission.code);
      }
    }

    return {
      user,
      roles,
      permissions: Array.from(permissionSet),
    };
  }

  private async issueTokenPair(
    user: User,
    roles: string[],
    permissions: string[],
    familyId?: string,
    meta?: RequestMeta,
  ) {
    const jti = uuidv4();
    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        roles,
        permissions,
        jti,
      },
      {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.configService.get<string>(
          'JWT_ACCESS_EXPIRES_IN',
          '15m',
        ) as `${number}${'s' | 'm' | 'h' | 'd'}`,
      },
    );

    const tokenFamilyId = familyId || uuidv4();
    const rawRefresh = randomBytes(48).toString('hex');
    const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const savedRefresh = await this.refreshRepo.save(
      this.refreshRepo.create({
        userId: user.id,
        tokenHash: this.hashToken(rawRefresh),
        familyId: tokenFamilyId,
        expiresAt: refreshExpiresAt,
        ipAddress: meta?.ipAddress ?? null,
        userAgent: meta?.userAgent ?? null,
      }),
    );

    return {
      accessToken,
      refreshToken: rawRefresh,
      refreshTokenId: savedRefresh.id,
      expiresIn: 900,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        emailVerified: user.emailVerified,
        roles,
        permissions,
      },
    };
  }

  async register(dto: RegisterDto, meta?: RequestMeta) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('Email address is already registered');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const rawVerifyToken = randomBytes(32).toString('hex');

    const user = await this.usersRepo.save(
      this.usersRepo.create({
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        phone: dto.phone?.trim() ?? null,
        status: UserStatus.ACTIVE,
        emailVerified: false,
        emailVerificationTokenHash: this.hashToken(rawVerifyToken),
      }),
    );

    let customerRole = await this.rolesRepo.findOne({ where: { name: 'customer' } });
    if (!customerRole) {
      customerRole = await this.rolesRepo.save(
        this.rolesRepo.create({ name: 'customer', description: 'Customer', isSystem: true }),
      );
    }
    await this.userRolesRepo.save(
      this.userRolesRepo.create({ userId: user.id, roleId: customerRole.id }),
    );

    const { roles, permissions } = await this.loadUserAuthContext(user.id);
    const tokens = await this.issueTokenPair(user, roles, permissions, undefined, meta);

    await this.auditLogsService.record({
      actorUserId: user.id,
      action: 'auth.register',
      resource: 'users',
      resourceId: user.id,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return {
      ...tokens,
      verificationToken:
        this.configService.get<string>('NODE_ENV') === 'test' ? rawVerifyToken : undefined,
    };
  }

  async login(dto: LoginDto, meta?: RequestMeta) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.usersRepo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email })
      .getOne();

    if (!user || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is inactive or suspended');
    }

    await this.usersRepo.update(user.id, { lastLoginAt: new Date() });
    const { roles, permissions } = await this.loadUserAuthContext(user.id);
    const tokens = await this.issueTokenPair(user, roles, permissions, undefined, meta);

    await this.auditLogsService.record({
      actorUserId: user.id,
      action: 'auth.login',
      resource: 'users',
      resourceId: user.id,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return tokens;
  }

  async refresh(rawRefreshToken: string, meta?: RequestMeta) {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.refreshRepo.findOne({ where: { tokenHash } });

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: revoke entire token family if a previously revoked token is presented
    if (stored.revokedAt) {
      await this.refreshRepo
        .createQueryBuilder()
        .update(RefreshToken)
        .set({ revokedAt: new Date() })
        .where('family_id = :familyId AND revoked_at IS NULL', { familyId: stored.familyId })
        .execute();
      throw new UnauthorizedException('Refresh token reuse detected; session revoked');
    }

    if (stored.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    const { user, roles, permissions } = await this.loadUserAuthContext(stored.userId);
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is inactive or suspended');
    }

    const next = await this.issueTokenPair(user, roles, permissions, stored.familyId, meta);
    await this.refreshRepo.update(stored.id, {
      revokedAt: new Date(),
      replacedByTokenId: next.refreshTokenId,
    });

    return next;
  }

  async logout(userId: string, rawRefreshToken?: string, accessJti?: string, accessExp?: number) {
    if (rawRefreshToken) {
      await this.refreshRepo.update(
        { tokenHash: this.hashToken(rawRefreshToken), userId },
        { revokedAt: new Date() },
      );
    } else {
      await this.refreshRepo
        .createQueryBuilder()
        .update(RefreshToken)
        .set({ revokedAt: new Date() })
        .where('user_id = :userId AND revoked_at IS NULL', { userId })
        .execute();
    }

    if (accessJti && accessExp) {
      const ttl = Math.max(0, accessExp - Math.floor(Date.now() / 1000));
      await this.redisService.blacklistAccessToken(accessJti, ttl);
    }

    return { loggedOut: true };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const tokenHash = this.hashToken(dto.token);
    const user = await this.usersRepo
      .createQueryBuilder('u')
      .addSelect('u.emailVerificationTokenHash')
      .where('u.email_verification_token_hash = :tokenHash', { tokenHash })
      .getOne();

    if (!user) {
      throw new UnauthorizedException('Invalid verification token');
    }

    await this.usersRepo.update(user.id, {
      emailVerified: true,
      emailVerificationTokenHash: null,
    });

    return { verified: true };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.usersRepo.findOne({ where: { email } });
    if (!user) {
      return { message: 'If an account exists, a password reset link has been sent.' };
    }

    const rawResetToken = randomBytes(32).toString('hex');
    await this.usersRepo.update(user.id, {
      passwordResetTokenHash: this.hashToken(rawResetToken),
      passwordResetExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    return {
      message: 'If an account exists, a password reset link has been sent.',
      resetToken: this.configService.get<string>('NODE_ENV') === 'test' ? rawResetToken : undefined,
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashToken(dto.token);
    const user = await this.usersRepo
      .createQueryBuilder('u')
      .addSelect(['u.passwordResetTokenHash', 'u.passwordResetExpiresAt'])
      .where('u.password_reset_token_hash = :tokenHash', { tokenHash })
      .getOne();

    if (
      !user ||
      !user.passwordResetExpiresAt ||
      user.passwordResetExpiresAt.getTime() < Date.now()
    ) {
      throw new UnauthorizedException('Invalid or expired password reset token');
    }

    const passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    await this.usersRepo.update(user.id, {
      passwordHash,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
    });

    // Revoke all refresh tokens on password reset
    await this.refreshRepo
      .createQueryBuilder()
      .update(RefreshToken)
      .set({ revokedAt: new Date() })
      .where('user_id = :userId AND revoked_at IS NULL', { userId: user.id })
      .execute();

    return { reset: true };
  }

  async me(userId: string) {
    const { user, roles, permissions } = await this.loadUserAuthContext(userId);
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      emailVerified: user.emailVerified,
      status: user.status,
      roles,
      permissions,
    };
  }
}
