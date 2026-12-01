import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '@/api/client';
import type { Brand, Category, Coupon, PaginatedResponse, ShippingMethod } from '@/api/types';
import { useToastStore } from '@/stores/toast.store';
import { Badge, Button, DataTable, Input, Modal, Select } from '@/ui-kit';

export function AdminCategoriesPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const { data, isLoading } = useQuery<PaginatedResponse<Category>>({
    queryKey: ['admin', 'categories'],
    queryFn: () => axiosInstance.get('/categories', { params: { limit: 100 } }).then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () => axiosInstance.post('/categories', { name, parentId: parentId || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      setModalOpen(false);
      setName('');
      pushToast({ title: 'Category created', variant: 'success' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => axiosInstance.delete(`/categories/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Category Management</h1>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          New Category
        </Button>
      </div>
      <DataTable
        data={data?.items || []}
        loading={isLoading}
        columns={[
          { key: 'name', header: 'Name', render: (c) => c.name },
          { key: 'slug', header: 'Slug', render: (c) => <code>{c.slug}</code> },
          {
            key: 'status',
            header: 'Status',
            render: (c) => (
              <Badge tone={c.isActive ? 'success' : 'neutral'}>
                {c.isActive ? 'Active' : 'Inactive'}
              </Badge>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (c) => (
              <Button size="sm" variant="danger" onClick={() => deleteMutation.mutate(c.id)}>
                Delete
              </Button>
            ),
          },
        ]}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Category">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Category Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Select
            label="Parent Category"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
          >
            <option value="">None (Top Level)</option>
            {(data?.items || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Button type="submit" loading={createMutation.isPending}>
            Create
          </Button>
        </form>
      </Modal>
    </div>
  );
}

export function AdminBrandsPage() {
  const [name, setName] = useState('');
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<PaginatedResponse<Brand>>({
    queryKey: ['admin', 'brands'],
    queryFn: () => axiosInstance.get('/brands', { params: { limit: 100 } }).then((r) => r.data),
  });
  const createMutation = useMutation({
    mutationFn: () => axiosInstance.post('/brands', { name }),
    onSuccess: () => {
      setName('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'brands'] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Brands Management</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="flex gap-2"
        >
          <Input
            placeholder="New brand name..."
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit">Add Brand</Button>
        </form>
      </div>
      <DataTable
        data={data?.items || []}
        loading={isLoading}
        columns={[
          { key: 'name', header: 'Name', render: (b) => b.name },
          { key: 'slug', header: 'Slug', render: (b) => <code>{b.slug}</code> },
          {
            key: 'active',
            header: 'Status',
            render: (b) => (
              <Badge tone={b.isActive ? 'success' : 'neutral'}>
                {b.isActive ? 'Active' : 'Inactive'}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}

interface InventoryRow {
  id: string;
  variantId: string;
  quantityOnHand: number;
  quantityReserved: number;
  lowStockThreshold: number;
  variant?: { sku: string; name: string; product?: { name: string } };
}

export function AdminInventoryPage() {
  const [filter, setFilter] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<InventoryRow | null>(null);
  const [delta, setDelta] = useState('10');
  const [reason, setReason] = useState('Warehouse restock');
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const { data, isLoading } = useQuery<PaginatedResponse<InventoryRow>>({
    queryKey: ['admin', 'inventory', filter],
    queryFn: () =>
      axiosInstance
        .get('/inventory', { params: { limit: 50, filter: filter || undefined } })
        .then((r) => r.data),
  });

  const adjustMutation = useMutation({
    mutationFn: () =>
      axiosInstance.post(`/inventory/${adjustTarget!.variantId}/adjust`, {
        quantityDelta: Number(delta),
        type: Number(delta) >= 0 ? 'restock' : 'adjustment',
        reason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'inventory'] });
      setAdjustTarget(null);
      pushToast({ title: 'Inventory adjusted', variant: 'success' });
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Inventory Management</h1>
      <DataTable
        data={data?.items || []}
        loading={isLoading}
        exportFilename="inventory-report.csv"
        toolbarExtra={
          <Select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All Stock</option>
            <option value="low_stock">Low Stock Alerts</option>
            <option value="out_of_stock">Out of Stock</option>
          </Select>
        }
        columns={[
          {
            key: 'sku',
            header: 'SKU',
            render: (r) => <code>{r.variant?.sku}</code>,
            exportValue: (r) => r.variant?.sku || '',
          },
          {
            key: 'product',
            header: 'Product',
            render: (r) => `${r.variant?.product?.name || ''} (${r.variant?.name || ''})`,
          },
          {
            key: 'onHand',
            header: 'On Hand',
            render: (r) => r.quantityOnHand,
            exportValue: (r) => r.quantityOnHand,
          },
          { key: 'reserved', header: 'Reserved', render: (r) => r.quantityReserved },
          {
            key: 'available',
            header: 'Available',
            render: (r) => {
              const avail = r.quantityOnHand - r.quantityReserved;
              return (
                <Badge
                  tone={
                    avail <= 0 ? 'danger' : avail <= r.lowStockThreshold ? 'warning' : 'success'
                  }
                >
                  {avail}
                </Badge>
              );
            },
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
              <Button size="sm" variant="outline" onClick={() => setAdjustTarget(r)}>
                Adjust Stock
              </Button>
            ),
          },
        ]}
      />
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Adjust Stock: ${adjustTarget?.variant?.sku}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adjustMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Quantity Delta (+ or -)"
            type="number"
            required
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
          />
          <Input
            label="Reason"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button type="submit" loading={adjustMutation.isPending}>
            Apply Adjustment
          </Button>
        </form>
      </Modal>
    </div>
  );
}

export function AdminCouponsPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    discountType: 'percentage',
    discountValue: '10',
    minOrderAmount: '',
  });
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<PaginatedResponse<Coupon>>({
    queryKey: ['admin', 'coupons'],
    queryFn: () => axiosInstance.get('/coupons').then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      axiosInstance.post('/coupons', {
        ...form,
        discountValue: Number(form.discountValue),
        minOrderAmount: form.minOrderAmount ? Number(form.minOrderAmount) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
      setModalOpen(false);
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Discounts & Coupons</h1>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          Create Coupon
        </Button>
      </div>
      <DataTable
        data={data?.items || []}
        loading={isLoading}
        columns={[
          {
            key: 'code',
            header: 'Code',
            render: (c) => <code className="font-bold">{c.code}</code>,
          },
          { key: 'type', header: 'Type', render: (c) => c.discountType },
          {
            key: 'value',
            header: 'Value',
            render: (c) =>
              c.discountType === 'percentage' ? `${c.discountValue}%` : `$${c.discountValue}`,
          },
          {
            key: 'usage',
            header: 'Uses',
            render: (c) => `${c.usageCount} / ${c.usageLimit ?? '∞'}`,
          },
          {
            key: 'active',
            header: 'Status',
            render: (c) => (
              <Badge tone={c.isActive ? 'success' : 'neutral'}>
                {c.isActive ? 'Active' : 'Inactive'}
              </Badge>
            ),
          },
        ]}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Coupon">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Code"
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
          />
          <Select
            label="Discount Type"
            value={form.discountType}
            onChange={(e) => setForm({ ...form, discountType: e.target.value })}
          >
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed Amount</option>
          </Select>
          <Input
            label="Discount Value"
            type="number"
            required
            value={form.discountValue}
            onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
          />
          <Input
            label="Min Order Amount ($)"
            type="number"
            value={form.minOrderAmount}
            onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
          />
          <Button type="submit">Create Coupon</Button>
        </form>
      </Modal>
    </div>
  );
}

interface PaymentRow {
  id: string;
  providerPaymentId: string;
  amount: string;
  status: string;
  order?: { orderNumber: string };
}

export function AdminPaymentsPage() {
  const [refundTarget, setRefundTarget] = useState<{ id: string; amount: string } | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('Customer refund');
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<PaginatedResponse<PaymentRow>>({
    queryKey: ['admin', 'payments'],
    queryFn: () => axiosInstance.get('/payments').then((r) => r.data),
  });

  const refundMutation = useMutation({
    mutationFn: () =>
      axiosInstance.post(`/payments/${refundTarget!.id}/refund`, {
        amount: Number(amount),
        reason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] });
      setRefundTarget(null);
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Payments & Refunds</h1>
      <DataTable<PaymentRow>
        data={data?.items || []}
        loading={isLoading}
        columns={[
          {
            key: 'providerId',
            header: 'Transaction ID',
            render: (p) => <code className="text-xs">{p.providerPaymentId}</code>,
          },
          { key: 'order', header: 'Order #', render: (p) => p.order?.orderNumber || '—' },
          { key: 'amount', header: 'Amount', render: (p) => `$${p.amount}` },
          {
            key: 'status',
            header: 'Status',
            render: (p) => (
              <Badge tone={p.status === 'succeeded' ? 'success' : 'warning'}>{p.status}</Badge>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (p) =>
              p.status === 'succeeded' ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRefundTarget(p);
                    setAmount(p.amount);
                  }}
                >
                  Issue Refund
                </Button>
              ) : null,
          },
        ]}
      />
      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title="Issue Refund"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            refundMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Refund Amount ($)"
            type="number"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Input
            label="Reason"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button type="submit" variant="danger">
            Confirm Refund
          </Button>
        </form>
      </Modal>
    </div>
  );
}

export function AdminShippingPage() {
  const { data: methods, isLoading } = useQuery<ShippingMethod[]>({
    queryKey: ['shipping-methods'],
    queryFn: () => axiosInstance.get('/shipping/methods').then((r) => r.data),
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Shipping Zones & Methods</h1>
      <DataTable<ShippingMethod>
        data={methods || []}
        loading={isLoading}
        columns={[
          { key: 'name', header: 'Method Name', render: (m) => m.name },
          { key: 'carrier', header: 'Carrier', render: (m) => m.carrier },
          { key: 'rate', header: 'Rate', render: (m) => `$${m.rate}` },
          {
            key: 'threshold',
            header: 'Free Over',
            render: (m) => (m.freeShippingThreshold ? `$${m.freeShippingThreshold}` : '—'),
          },
          {
            key: 'eta',
            header: 'ETA (Days)',
            render: (m) => `${m.estimatedDaysMin}-${m.estimatedDaysMax}`,
          },
        ]}
      />
    </div>
  );
}

interface SalesReportRow {
  id: string;
  date: string;
  ordersCount: string;
  revenue: string;
}

interface ProductPerfRow {
  id: string;
  sku: string;
  name: string;
  salesCount: number;
  ratingAvg: string;
}

export function AdminReportsPage() {
  const { data: sales, isLoading } = useQuery<
    Array<{ date: string; ordersCount: string; revenue: string }>
  >({
    queryKey: ['admin', 'reports', 'sales'],
    queryFn: () => axiosInstance.get('/reports/sales').then((r) => r.data),
  });
  const { data: productPerf } = useQuery<ProductPerfRow[]>({
    queryKey: ['admin', 'reports', 'products'],
    queryFn: () => axiosInstance.get('/reports/products').then((r) => r.data),
  });

  const salesRows: SalesReportRow[] = (sales || []).map((s, idx) => ({
    id: `${s.date}-${idx}`,
    ...s,
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Reports & Analytics</h1>
      <DataTable<SalesReportRow>
        data={salesRows}
        loading={isLoading}
        exportFilename="sales-report.csv"
        columns={[
          { key: 'date', header: 'Date', render: (r) => r.date, exportValue: (r) => r.date },
          {
            key: 'orders',
            header: 'Orders',
            render: (r) => r.ordersCount,
            exportValue: (r) => r.ordersCount,
          },
          {
            key: 'revenue',
            header: 'Revenue',
            render: (r) => `$${r.revenue}`,
            exportValue: (r) => r.revenue,
          },
        ]}
      />
      <h2 className="text-lg font-semibold">Top Performing Products</h2>
      <DataTable<ProductPerfRow>
        data={productPerf || []}
        exportFilename="product-performance.csv"
        columns={[
          { key: 'sku', header: 'SKU', render: (p) => p.sku, exportValue: (p) => p.sku },
          { key: 'name', header: 'Product', render: (p) => p.name, exportValue: (p) => p.name },
          {
            key: 'salesCount',
            header: 'Units Sold',
            render: (p) => p.salesCount,
            exportValue: (p) => p.salesCount,
          },
          { key: 'ratingAvg', header: 'Rating', render: (p) => p.ratingAvg },
        ]}
      />
    </div>
  );
}

interface SettingRow {
  id: string;
  key: string;
  group: string;
  value: unknown;
  description?: string | null;
}

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const { data: settings, isLoading } = useQuery<SettingRow[]>({
    queryKey: ['admin', 'settings'],
    queryFn: () => axiosInstance.get('/settings').then((r) => r.data),
  });
  const [edits, setEdits] = useState<Record<string, string>>({});

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = (settings || []).map((s) => ({
        key: s.key,
        group: s.group,
        value: edits[s.key] !== undefined ? JSON.parse(edits[s.key]) : s.value,
      }));
      return axiosInstance.put('/settings', { settings: payload });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      pushToast({ title: 'Settings saved', variant: 'success' });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">System Configuration</h1>
        <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
          Save Changes
        </Button>
      </div>
      <DataTable<SettingRow>
        data={settings || []}
        loading={isLoading}
        columns={[
          { key: 'group', header: 'Group', render: (s) => <Badge>{s.group}</Badge> },
          { key: 'key', header: 'Key', render: (s) => <code>{s.key}</code> },
          {
            key: 'value',
            header: 'JSON Value',
            render: (s) => (
              <Input
                value={edits[s.key] ?? JSON.stringify(s.value)}
                onChange={(e) => setEdits({ ...edits, [s.key]: e.target.value })}
              />
            ),
          },
          { key: 'desc', header: 'Description', render: (s) => s.description || '—' },
        ]}
      />
    </div>
  );
}

interface AuditLogRow {
  id: string;
  createdAt: string;
  actor?: { email: string } | null;
  action: string;
  resource: string;
  ipAddress?: string | null;
}

export function AdminAuditLogsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery<PaginatedResponse<AuditLogRow>>({
    queryKey: ['admin', 'audit-logs', page],
    queryFn: () =>
      axiosInstance.get('/audit-logs', { params: { page, limit: 20 } }).then((r) => r.data),
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Security Audit Logs</h1>
      <DataTable<AuditLogRow>
        data={data?.items || []}
        loading={isLoading}
        total={data?.meta?.total || 0}
        page={page}
        limit={20}
        onPageChange={setPage}
        columns={[
          {
            key: 'createdAt',
            header: 'Timestamp',
            render: (l) => new Date(l.createdAt).toLocaleString(),
          },
          { key: 'actor', header: 'Actor', render: (l) => l.actor?.email || 'System' },
          { key: 'action', header: 'Action', render: (l) => <code>{l.action}</code> },
          { key: 'resource', header: 'Resource', render: (l) => l.resource },
          { key: 'ip', header: 'IP Address', render: (l) => l.ipAddress || '—' },
        ]}
      />
    </div>
  );
}
