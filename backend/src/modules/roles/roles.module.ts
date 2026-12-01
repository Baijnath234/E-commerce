import {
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
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, IsUUID } from 'class-validator';
import { In, Repository } from 'typeorm';
import { Permission, Role, RolePermission, UserRole } from '@/database/entities';
import { CurrentUser, RequirePermissions } from '@/common/decorators/auth.decorators';
import { AuditLogsService } from '@/modules/audit-logs/audit-logs.module';

class CreateRoleDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  permissionIds?: string[];
}

class AssignRoleDto {
  @IsUUID('4')
  userId!: string;

  @IsUUID('4')
  roleId!: string;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role) private readonly roleRepo: Repository<Role>,
    @InjectRepository(Permission) private readonly permRepo: Repository<Permission>,
    @InjectRepository(RolePermission) private readonly rpRepo: Repository<RolePermission>,
    @InjectRepository(UserRole) private readonly urRepo: Repository<UserRole>,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  findAllRoles() {
    return this.roleRepo.find({
      relations: ['rolePermissions', 'rolePermissions.permission'],
      order: { name: 'ASC' },
    });
  }

  findAllPermissions() {
    return this.permRepo.find({ order: { code: 'ASC' } });
  }

  async createRole(dto: CreateRoleDto, actorUserId: string) {
    const role = await this.roleRepo.save(
      this.roleRepo.create({ name: dto.name, description: dto.description ?? null }),
    );
    if (dto.permissionIds?.length) {
      const perms = await this.permRepo.findBy({ id: In(dto.permissionIds) });
      await this.rpRepo.save(
        perms.map((p) => this.rpRepo.create({ roleId: role.id, permissionId: p.id })),
      );
    }
    await this.auditLogsService.record({
      actorUserId,
      action: 'roles.create',
      resource: 'roles',
      resourceId: role.id,
      changes: { name: role.name },
    });
    return this.roleRepo.findOne({
      where: { id: role.id },
      relations: ['rolePermissions', 'rolePermissions.permission'],
    });
  }

  async updateRolePermissions(roleId: string, permissionIds: string[], actorUserId: string) {
    const role = await this.roleRepo.findOne({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Role not found');
    await this.rpRepo.delete({ roleId });
    if (permissionIds.length) {
      await this.rpRepo.save(
        permissionIds.map((permissionId) => this.rpRepo.create({ roleId, permissionId })),
      );
    }
    await this.auditLogsService.record({
      actorUserId,
      action: 'roles.update_permissions',
      resource: 'roles',
      resourceId: roleId,
      changes: { permissionIds },
    });
    return this.roleRepo.findOne({
      where: { id: roleId },
      relations: ['rolePermissions', 'rolePermissions.permission'],
    });
  }

  async assignRoleToUser(dto: AssignRoleDto, actorUserId: string) {
    const existing = await this.urRepo.findOne({
      where: { userId: dto.userId, roleId: dto.roleId },
    });
    if (!existing) {
      await this.urRepo.save(this.urRepo.create(dto));
      await this.auditLogsService.record({
        actorUserId,
        action: 'roles.assign_user',
        resource: 'user_roles',
        changes: { ...dto },
      });
    }
    return { assigned: true };
  }

  async deleteRole(id: string) {
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isSystem) throw new NotFoundException('System roles cannot be deleted');
    await this.roleRepo.delete(id);
    return { deleted: true };
  }
}

@ApiTags('Roles & Permissions')
@ApiBearerAuth()
@Controller({ path: 'roles', version: '1' })
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermissions('roles:write')
  findAll() {
    return this.rolesService.findAllRoles();
  }

  @Get('permissions')
  @RequirePermissions('roles:write')
  findAllPermissions() {
    return this.rolesService.findAllPermissions();
  }

  @Post()
  @RequirePermissions('roles:write')
  create(@Body() dto: CreateRoleDto, @CurrentUser('id') actorId: string) {
    return this.rolesService.createRole(dto, actorId);
  }

  @Patch(':id/permissions')
  @RequirePermissions('roles:write')
  updatePermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { permissionIds: string[] },
    @CurrentUser('id') actorId: string,
  ) {
    return this.rolesService.updateRolePermissions(id, body.permissionIds || [], actorId);
  }

  @Post('assign')
  @RequirePermissions('roles:write')
  assign(@Body() dto: AssignRoleDto, @CurrentUser('id') actorId: string) {
    return this.rolesService.assignRoleToUser(dto, actorId);
  }

  @Delete(':id')
  @RequirePermissions('roles:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.rolesService.deleteRole(id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Role, Permission, RolePermission, UserRole])],
  controllers: [RolesController],
  providers: [RolesService],
  exports: [RolesService],
})
export class RolesModule {}
