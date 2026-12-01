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
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as argon2 from 'argon2';
import { IsBoolean, IsEnum, IsOptional, IsString, Length, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { Address, Order, User, UserStatus } from '@/database/entities';
import { CurrentUser, RequirePermissions } from '@/common/decorators/auth.decorators';
import {
  PaginationQueryDto,
  buildPaginatedResult,
  getPaginationParams,
} from '@/common/dto/pagination.dto';

class UserQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @IsOptional()
  @IsString()
  pushToken?: string;
}

export class ChangePasswordDto {
  @IsString()
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  newPassword!: string;
}

export class AddressDto {
  @IsOptional()
  @IsString()
  label?: string;

  @IsString()
  fullName!: string;

  @IsString()
  phone!: string;

  @IsString()
  line1!: string;

  @IsOptional()
  @IsString()
  line2?: string;

  @IsString()
  city!: string;

  @IsString()
  state!: string;

  @IsString()
  postalCode!: string;

  @IsString()
  @Length(2, 2)
  countryCode!: string;

  @IsOptional()
  @IsBoolean()
  isDefaultShipping?: boolean;

  @IsOptional()
  @IsBoolean()
  isDefaultBilling?: boolean;
}

export class UpdateUserStatusDto {
  @IsEnum(UserStatus)
  status!: UserStatus;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Address) private readonly addressRepo: Repository<Address>,
    @InjectRepository(Order) private readonly ordersRepo: Repository<Order>,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    Object.assign(user, {
      firstName: dto.firstName?.trim() ?? user.firstName,
      lastName: dto.lastName?.trim() ?? user.lastName,
      phone: dto.phone !== undefined ? dto.phone.trim() : user.phone,
      avatarUrl: dto.avatarUrl !== undefined ? dto.avatarUrl : user.avatarUrl,
      pushToken: dto.pushToken !== undefined ? dto.pushToken : user.pushToken,
    });
    return this.usersRepo.save(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.usersRepo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :userId', { userId })
      .getOne();
    if (!user || !(await argon2.verify(user.passwordHash, dto.currentPassword))) {
      throw new BadRequestException('Current password is incorrect');
    }
    const passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    await this.usersRepo.update(userId, { passwordHash });
    return { updated: true };
  }

  async listAddresses(userId: string) {
    return this.addressRepo.find({ where: { userId }, order: { createdAt: 'DESC' } });
  }

  async createAddress(userId: string, dto: AddressDto) {
    if (dto.isDefaultShipping) {
      await this.addressRepo.update({ userId }, { isDefaultShipping: false });
    }
    if (dto.isDefaultBilling) {
      await this.addressRepo.update({ userId }, { isDefaultBilling: false });
    }
    return this.addressRepo.save(
      this.addressRepo.create({
        ...dto,
        countryCode: dto.countryCode.toUpperCase(),
        userId,
      }),
    );
  }

  async updateAddress(userId: string, id: string, dto: Partial<AddressDto>) {
    const addr = await this.addressRepo.findOne({ where: { id, userId } });
    if (!addr) throw new NotFoundException('Address not found');
    if (dto.isDefaultShipping) {
      await this.addressRepo.update({ userId }, { isDefaultShipping: false });
    }
    if (dto.isDefaultBilling) {
      await this.addressRepo.update({ userId }, { isDefaultBilling: false });
    }
    Object.assign(addr, {
      ...dto,
      countryCode: dto.countryCode ? dto.countryCode.toUpperCase() : addr.countryCode,
    });
    return this.addressRepo.save(addr);
  }

  async deleteAddress(userId: string, id: string) {
    const res = await this.addressRepo.delete({ id, userId });
    if (!res.affected) throw new NotFoundException('Address not found');
    return { deleted: true };
  }

  async findAllCustomers(query: UserQueryDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const qb = this.usersRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.userRoles', 'ur')
      .leftJoinAndSelect('ur.role', 'r')
      .orderBy('u.createdAt', query.sortOrder)
      .skip(skip)
      .take(limit);

    if (query.search) {
      qb.andWhere('(u.email ILIKE :q OR u.firstName ILIKE :q OR u.lastName ILIKE :q)', {
        q: `%${query.search}%`,
      });
    }
    if (query.status) {
      qb.andWhere('u.status = :status', { status: query.status });
    }

    const [items, total] = await qb.getManyAndCount();
    return buildPaginatedResult(items, total, page, limit);
  }

  async findCustomerById(id: string) {
    const user = await this.usersRepo.findOne({
      where: { id },
      relations: ['addresses', 'userRoles', 'userRoles.role'],
    });
    if (!user) throw new NotFoundException('Customer not found');
    const orders = await this.ordersRepo.find({
      where: { userId: id },
      order: { createdAt: 'DESC' },
      take: 25,
    });
    return { ...user, orders };
  }

  async updateStatus(id: string, dto: UpdateUserStatusDto, actorUserId: string) {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Customer not found');
    const previous = user.status;
    user.status = dto.status;
    const saved = await this.usersRepo.save(user);
    await this.auditLogsService.record({
      actorUserId,
      action: 'users.status_update',
      resource: 'users',
      resourceId: id,
      changes: { previous, next: dto.status },
    });
    return saved;
  }
}

@ApiTags('Users')
@ApiBearerAuth()
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Patch('me')
  updateProfile(@CurrentUser('id') userId: string, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Patch('me/password')
  changePassword(@CurrentUser('id') userId: string, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(userId, dto);
  }

  @Get('me/addresses')
  listAddresses(@CurrentUser('id') userId: string) {
    return this.usersService.listAddresses(userId);
  }

  @Post('me/addresses')
  createAddress(@CurrentUser('id') userId: string, @Body() dto: AddressDto) {
    return this.usersService.createAddress(userId, dto);
  }

  @Patch('me/addresses/:id')
  updateAddress(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Partial<AddressDto>,
  ) {
    return this.usersService.updateAddress(userId, id, dto);
  }

  @Delete('me/addresses/:id')
  deleteAddress(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.deleteAddress(userId, id);
  }

  @Get()
  @RequirePermissions('customers:read')
  findAll(@Query() query: UserQueryDto) {
    return this.usersService.findAllCustomers(query);
  }

  @Get(':id')
  @RequirePermissions('customers:read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findCustomerById(id);
  }

  @Patch(':id/status')
  @RequirePermissions('customers:write')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.usersService.updateStatus(id, dto, actorId);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([User, Address, Order])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
