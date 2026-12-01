import {
  Controller,
  Get,
  Global,
  Injectable,
  Logger,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { InjectQueue, Processor, WorkerHost, BullModule } from '@nestjs/bullmq';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Job, Queue } from 'bullmq';
import * as nodemailer from 'nodemailer';
import { Repository } from 'typeorm';
import { Notification, NotificationType } from '@/database/entities';
import { CurrentUser } from '@/common/decorators/auth.decorators';
import { PaginationQueryDto, buildPaginatedResult } from '@/common/dto/pagination.dto';

export const QUEUE_NOTIFICATIONS = 'notifications';
export const QUEUE_MAINTENANCE = 'maintenance';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification) private readonly repo: Repository<Notification>,
    @InjectQueue(QUEUE_NOTIFICATIONS) private readonly queue: Queue,
  ) {}

  async listForUser(userId: string, query: PaginationQueryDto) {
    const [items, total] = await this.repo.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return buildPaginatedResult(items, total, query.page, query.limit);
  }

  async markRead(userId: string, id: string) {
    await this.repo.update({ id, userId }, { isRead: true, readAt: new Date() });
    return { read: true };
  }

  async markAllRead(userId: string) {
    await this.repo.update({ userId, isRead: false }, { isRead: true, readAt: new Date() });
    return { readAll: true };
  }

  async createAndDispatch(params: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    email?: string;
    data?: Record<string, unknown>;
  }) {
    const notification = await this.repo.save(
      this.repo.create({
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        data: params.data ?? {},
      }),
    );

    await this.queue
      .add(
        params.type,
        {
          notificationId: notification.id,
          email: params.email,
          title: params.title,
          message: params.message,
          data: params.data ?? {},
        },
        { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: 100 },
      )
      .catch((err) => this.logger.warn(`Failed to enqueue notification job: ${err.message}`));

    return notification;
  }

  async enqueueInvoiceGeneration(orderId: string, email: string) {
    await this.queue
      .add('generate_invoice', { orderId, email }, { attempts: 3, removeOnComplete: 100 })
      .catch((err) => this.logger.warn(`Failed to enqueue invoice job: ${err.message}`));
  }

  async enqueueLowStockAlert(variantId: string, sku: string, available: number) {
    await this.queue
      .add('low_stock_alert', { variantId, sku, available }, { attempts: 2, removeOnComplete: 50 })
      .catch((err) => this.logger.warn(`Failed to enqueue low stock job: ${err.message}`));
  }
}

@Processor(QUEUE_NOTIFICATIONS)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);
  private readonly transporter: nodemailer.Transporter | null;

  constructor(private readonly configService: ConfigService) {
    super();
    const host = this.configService.get<string>('SMTP_HOST');
    if (host) {
      this.transporter = nodemailer.createTransport({
        host,
        port: this.configService.get<number>('SMTP_PORT', 587),
        auth: this.configService.get<string>('SMTP_USER')
          ? {
              user: this.configService.get<string>('SMTP_USER'),
              pass: this.configService.get<string>('SMTP_PASS'),
            }
          : undefined,
      });
    } else {
      this.transporter = null;
    }
  }

  async process(job: Job<Record<string, unknown>>) {
    this.logger.log(`Processing job [${job.name}] id=${job.id}`);
    const email = job.data.email as string | undefined;
    if (email && this.transporter) {
      await this.transporter.sendMail({
        from: this.configService.get<string>('EMAIL_FROM', 'no-reply@aethercommerce.io'),
        to: email,
        subject: (job.data.title as string) || `Update: ${job.name}`,
        text: (job.data.message as string) || JSON.stringify(job.data),
      });
    }
    return { processed: true, jobName: job.name };
  }
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  list(@CurrentUser('id') userId: string, @Query() query: PaginationQueryDto) {
    return this.service.listForUser(userId, query);
  }

  @Patch(':id/read')
  markRead(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.markRead(userId, id);
  }

  @Patch('read-all')
  markAllRead(@CurrentUser('id') userId: string) {
    return this.service.markAllRead(userId);
  }
}

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([Notification]),
    BullModule.registerQueue({ name: QUEUE_NOTIFICATIONS }),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService, BullModule],
})
export class NotificationsModule {}
