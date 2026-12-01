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
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { Repository } from 'typeorm';
import {
  NotificationType,
  Order,
  Shipment,
  ShipmentStatus,
  ShippingMethod,
  ShippingZone,
} from '@/database/entities';
import { Public, RequirePermissions } from '@/common/decorators/auth.decorators';
import { NotificationsService } from '@/modules/notifications/notifications.module';

class CreateZoneDto {
  @IsString()
  name!: string;

  @IsArray()
  @IsString({ each: true })
  countries!: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class CreateMethodDto {
  @IsUUID('4')
  zoneId!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  carrier!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  rate!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  freeShippingThreshold?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  estimatedDaysMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  estimatedDaysMax?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class CreateOrUpdateShipmentDto {
  @IsUUID('4')
  orderId!: string;

  @IsString()
  carrier!: string;

  @IsOptional()
  @IsString()
  trackingNumber?: string;

  @IsOptional()
  @IsString()
  trackingUrl?: string;

  @IsEnum(ShipmentStatus)
  status!: ShipmentStatus;

  @IsOptional()
  @IsString()
  eventMessage?: string;

  @IsOptional()
  @IsString()
  location?: string;
}

@Injectable()
export class ShippingService {
  constructor(
    @InjectRepository(ShippingZone) private readonly zoneRepo: Repository<ShippingZone>,
    @InjectRepository(ShippingMethod) private readonly methodRepo: Repository<ShippingMethod>,
    @InjectRepository(Shipment) private readonly shipmentRepo: Repository<Shipment>,
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    private readonly notifications: NotificationsService,
  ) {}

  listZones() {
    return this.zoneRepo.find({ relations: ['methods'], order: { name: 'ASC' } });
  }

  createZone(dto: CreateZoneDto) {
    return this.zoneRepo.save(
      this.zoneRepo.create({ ...dto, countries: dto.countries.map((c) => c.toUpperCase()) }),
    );
  }

  async deleteZone(id: string) {
    await this.zoneRepo.delete(id);
    return { deleted: true };
  }

  async listMethodsForCountry(countryCode?: string) {
    const methods = await this.methodRepo.find({
      where: { isActive: true },
      relations: ['zone'],
      order: { rate: 'ASC' },
    });
    if (!countryCode) return methods;
    const upper = countryCode.toUpperCase();
    const matched = methods.filter(
      (m) =>
        m.zone?.isActive && (m.zone.countries.includes(upper) || m.zone.countries.includes('*')),
    );
    return matched.length ? matched : methods;
  }

  createMethod(dto: CreateMethodDto) {
    return this.methodRepo.save(
      this.methodRepo.create({
        ...dto,
        rate: dto.rate.toFixed(2),
        freeShippingThreshold:
          dto.freeShippingThreshold != null ? dto.freeShippingThreshold.toFixed(2) : null,
      }),
    );
  }

  async updateMethod(id: string, dto: Partial<CreateMethodDto>) {
    const method = await this.methodRepo.findOne({ where: { id } });
    if (!method) throw new NotFoundException('Shipping method not found');
    Object.assign(method, {
      ...dto,
      rate: dto.rate !== undefined ? dto.rate.toFixed(2) : method.rate,
      freeShippingThreshold:
        dto.freeShippingThreshold !== undefined
          ? dto.freeShippingThreshold !== null
            ? dto.freeShippingThreshold.toFixed(2)
            : null
          : method.freeShippingThreshold,
    });
    return this.methodRepo.save(method);
  }

  async deleteMethod(id: string) {
    await this.methodRepo.delete(id);
    return { deleted: true };
  }

  async upsertShipment(dto: CreateOrUpdateShipmentDto) {
    const order = await this.orderRepo.findOne({ where: { id: dto.orderId }, relations: ['user'] });
    if (!order) throw new NotFoundException('Order not found');

    let shipment = await this.shipmentRepo.findOne({ where: { orderId: dto.orderId } });
    const eventEntry = {
      status: dto.status,
      location: dto.location,
      timestamp: new Date().toISOString(),
      message: dto.eventMessage || `Shipment marked as ${dto.status}`,
    };

    if (!shipment) {
      shipment = this.shipmentRepo.create({
        orderId: dto.orderId,
        carrier: dto.carrier,
        trackingNumber: dto.trackingNumber ?? null,
        trackingUrl: dto.trackingUrl ?? null,
        status: dto.status,
        shippedAt: dto.status === ShipmentStatus.IN_TRANSIT ? new Date() : null,
        deliveredAt: dto.status === ShipmentStatus.DELIVERED ? new Date() : null,
        events: [eventEntry],
      });
    } else {
      shipment.carrier = dto.carrier;
      shipment.trackingNumber = dto.trackingNumber ?? shipment.trackingNumber;
      shipment.trackingUrl = dto.trackingUrl ?? shipment.trackingUrl;
      shipment.status = dto.status;
      if (dto.status === ShipmentStatus.IN_TRANSIT && !shipment.shippedAt) {
        shipment.shippedAt = new Date();
      }
      if (dto.status === ShipmentStatus.DELIVERED) {
        shipment.deliveredAt = new Date();
      }
      shipment.events = [...(shipment.events || []), eventEntry];
    }

    const saved = await this.shipmentRepo.save(shipment);
    await this.notifications.createAndDispatch({
      userId: order.userId,
      email: order.user?.email,
      type: NotificationType.SHIPMENT_UPDATE,
      title: `Order ${order.orderNumber} shipment update`,
      message: eventEntry.message,
      data: { orderId: order.id, trackingNumber: saved.trackingNumber, status: saved.status },
    });
    return saved;
  }
}

@ApiTags('Shipping')
@Controller({ path: 'shipping', version: '1' })
export class ShippingController {
  constructor(private readonly service: ShippingService) {}

  @Public()
  @Get('methods')
  listMethods(@Query('country') country?: string) {
    return this.service.listMethodsForCountry(country);
  }

  @ApiBearerAuth()
  @Get('zones')
  @RequirePermissions('shipping:write')
  listZones() {
    return this.service.listZones();
  }

  @ApiBearerAuth()
  @Post('zones')
  @RequirePermissions('shipping:write')
  createZone(@Body() dto: CreateZoneDto) {
    return this.service.createZone(dto);
  }

  @ApiBearerAuth()
  @Delete('zones/:id')
  @RequirePermissions('shipping:write')
  deleteZone(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteZone(id);
  }

  @ApiBearerAuth()
  @Post('methods')
  @RequirePermissions('shipping:write')
  createMethod(@Body() dto: CreateMethodDto) {
    return this.service.createMethod(dto);
  }

  @ApiBearerAuth()
  @Patch('methods/:id')
  @RequirePermissions('shipping:write')
  updateMethod(@Param('id', ParseUUIDPipe) id: string, @Body() dto: Partial<CreateMethodDto>) {
    return this.service.updateMethod(id, dto);
  }

  @ApiBearerAuth()
  @Delete('methods/:id')
  @RequirePermissions('shipping:write')
  deleteMethod(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteMethod(id);
  }

  @ApiBearerAuth()
  @Post('shipments')
  @RequirePermissions('orders:write')
  upsertShipment(@Body() dto: CreateOrUpdateShipmentDto) {
    return this.service.upsertShipment(dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([ShippingZone, ShippingMethod, Shipment, Order])],
  controllers: [ShippingController],
  providers: [ShippingService],
  exports: [ShippingService],
})
export class ShippingModule {}
