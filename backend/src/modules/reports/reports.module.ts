import { Controller, Get, Header, Injectable, Module, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Repository } from 'typeorm';
import {
  Inventory,
  Order,
  OrderPaymentStatus,
  OrderStatus,
  Product,
  User,
} from '@/database/entities';
import { RequirePermissions } from '@/common/decorators/auth.decorators';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(Inventory) private readonly invRepo: Repository<Inventory>,
  ) {}

  async getDashboardSummary() {
    const revenueAgg = await this.orderRepo
      .createQueryBuilder('o')
      .select('COALESCE(SUM(o.grandTotal), 0)', 'totalRevenue')
      .addSelect('COUNT(o.id)', 'totalOrders')
      .where('o.paymentStatus = :paid', { paid: OrderPaymentStatus.PAID })
      .getRawOne<{ totalRevenue: string; totalOrders: string }>();

    const allOrdersCount = await this.orderRepo.count();
    const pendingOrdersCount = await this.orderRepo.count({
      where: { status: OrderStatus.PENDING },
    });
    const totalCustomers = await this.userRepo.count();
    const totalProducts = await this.productRepo.count();

    const lowStockCount = await this.invRepo
      .createQueryBuilder('inv')
      .where('(inv.quantityOnHand - inv.quantityReserved) <= inv.lowStockThreshold')
      .getCount();

    const recentOrders = await this.orderRepo.find({
      relations: ['user'],
      order: { createdAt: 'DESC' },
      take: 8,
    });

    const monthlyRevenue = await this.orderRepo
      .createQueryBuilder('o')
      .select("TO_CHAR(DATE_TRUNC('month', o.createdAt), 'YYYY-MM')", 'month')
      .addSelect('COALESCE(SUM(o.grandTotal), 0)', 'revenue')
      .addSelect('COUNT(o.id)', 'orders')
      .where('o.paymentStatus = :paid', { paid: OrderPaymentStatus.PAID })
      .groupBy("DATE_TRUNC('month', o.createdAt)")
      .orderBy('month', 'ASC')
      .limit(12)
      .getRawMany();

    return {
      kpis: {
        totalRevenue: Number(revenueAgg?.totalRevenue || 0),
        totalOrders: allOrdersCount,
        paidOrders: Number(revenueAgg?.totalOrders || 0),
        pendingOrders: pendingOrdersCount,
        totalCustomers,
        totalProducts,
        lowStockProducts: lowStockCount,
      },
      revenueSeries: monthlyRevenue.map((r) => ({
        month: r.month,
        revenue: Number(r.revenue),
        orders: Number(r.orders),
      })),
      recentOrders,
    };
  }

  async getSalesReport(from?: string, to?: string) {
    const qb = this.orderRepo
      .createQueryBuilder('o')
      .select("TO_CHAR(DATE_TRUNC('day', o.createdAt), 'YYYY-MM-DD')", 'date')
      .addSelect('COUNT(o.id)', 'ordersCount')
      .addSelect('COALESCE(SUM(o.subtotal), 0)', 'subtotal')
      .addSelect('COALESCE(SUM(o.discountTotal), 0)', 'discounts')
      .addSelect('COALESCE(SUM(o.taxTotal), 0)', 'tax')
      .addSelect('COALESCE(SUM(o.grandTotal), 0)', 'revenue')
      .where('o.paymentStatus = :paid', { paid: OrderPaymentStatus.PAID })
      .groupBy("DATE_TRUNC('day', o.createdAt)")
      .orderBy('date', 'DESC');

    if (from) qb.andWhere('o.createdAt >= :from', { from: new Date(from) });
    if (to) qb.andWhere('o.createdAt <= :to', { to: new Date(to) });

    return qb.getRawMany();
  }

  async getProductPerformance() {
    return this.productRepo.find({
      select: ['id', 'sku', 'name', 'basePrice', 'salesCount', 'ratingAvg', 'reviewCount'],
      order: { salesCount: 'DESC' },
      take: 50,
    });
  }

  async exportSalesCsv(from?: string, to?: string): Promise<string> {
    const rows = await this.getSalesReport(from, to);
    const header = 'date,ordersCount,subtotal,discounts,tax,revenue\n';
    const body = rows
      .map((r) => `${r.date},${r.ordersCount},${r.subtotal},${r.discounts},${r.tax},${r.revenue}`)
      .join('\n');
    return header + body;
  }
}

@ApiTags('Reports')
@ApiBearerAuth()
@Controller({ path: 'reports', version: '1' })
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('dashboard')
  @RequirePermissions('dashboard:read')
  dashboard() {
    return this.service.getDashboardSummary();
  }

  @Get('sales')
  @RequirePermissions('reports:read')
  sales(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.getSalesReport(from, to);
  }

  @Get('products')
  @RequirePermissions('reports:read')
  productPerformance() {
    return this.service.getProductPerformance();
  }

  @Get('sales/export')
  @RequirePermissions('reports:read')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="sales-report.csv"')
  exportCsv(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.exportSalesCsv(from, to);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Order, User, Product, Inventory])],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
