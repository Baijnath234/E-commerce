import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { axiosInstance } from '@/api/client';
import type { Order } from '@/api/types';
import { Badge, DataTable, ErrorState, Skeleton } from '@/ui-kit';

interface DashboardData {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    paidOrders: number;
    pendingOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockProducts: number;
  };
  revenueSeries: Array<{ month: string; revenue: number; orders: number }>;
  recentOrders: Order[];
}

export function AdminDashboardPage() {
  const { data, isLoading, isError, refetch } = useQuery<DashboardData>({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => axiosInstance.get('/reports/dashboard').then((r) => r.data),
  });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const kpiItems = [
    { label: 'Total Revenue', value: `$${data.kpis.totalRevenue.toFixed(2)}` },
    { label: 'Total Orders', value: data.kpis.totalOrders },
    { label: 'Pending Orders', value: data.kpis.pendingOrders },
    { label: 'Customers', value: data.kpis.totalCustomers },
    { label: 'Products', value: data.kpis.totalProducts },
    { label: 'Low Stock SKUs', value: data.kpis.lowStockProducts },
  ];

  const maxRev = Math.max(1, ...data.revenueSeries.map((r) => r.revenue));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Executive Overview</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {kpiItems.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="mt-1 text-2xl font-bold">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Revenue Analytics Bar Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold mb-4">Monthly Revenue & Order Volume</h2>
        {data.revenueSeries.length === 0 ? (
          <p className="text-sm text-slate-500">No paid orders recorded yet.</p>
        ) : (
          <div className="flex items-end gap-4 h-48 pt-4 overflow-x-auto">
            {data.revenueSeries.map((point) => (
              <div key={point.month} className="flex flex-col items-center gap-1 min-w-[64px]">
                <span className="text-[11px] font-medium text-slate-500">
                  ${point.revenue.toFixed(0)}
                </span>
                <div
                  className="w-10 rounded-t-md bg-sky-500 transition-all"
                  style={{ height: `${Math.max(8, (point.revenue / maxRev) * 130)}px` }}
                />
                <span className="text-xs text-slate-500">{point.month}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Orders Table */}
      <div className="space-y-2">
        <h2 className="text-base font-semibold">Recent Orders</h2>
        <DataTable
          data={data.recentOrders}
          columns={[
            {
              key: 'orderNumber',
              header: 'Order #',
              render: (o) => <span className="font-medium">{o.orderNumber}</span>,
            },
            { key: 'customer', header: 'Customer', render: (o) => o.user?.email || '—' },
            {
              key: 'status',
              header: 'Status',
              render: (o) => <Badge tone="info">{o.status}</Badge>,
            },
            {
              key: 'payment',
              header: 'Payment',
              render: (o) => (
                <Badge tone={o.paymentStatus === 'paid' ? 'success' : 'warning'}>
                  {o.paymentStatus}
                </Badge>
              ),
            },
            { key: 'total', header: 'Total', render: (o) => `$${o.grandTotal}` },
            {
              key: 'date',
              header: 'Placed',
              render: (o) => new Date(o.createdAt).toLocaleDateString(),
            },
          ]}
        />
      </div>
    </div>
  );
}
