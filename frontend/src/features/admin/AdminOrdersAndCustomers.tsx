import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '@/api/client';
import type { Order, PaginatedResponse, UserProfile } from '@/api/types';
import { useToastStore } from '@/stores/toast.store';
import { Badge, Button, DataTable, Input, Modal, Select } from '@/ui-kit';

export function AdminOrdersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [carrier, setCarrier] = useState('UPS');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipStatus, setShipStatus] = useState('in_transit');

  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<PaginatedResponse<Order>>({
    queryKey: ['admin', 'orders', { page, search, statusFilter }],
    queryFn: () =>
      axiosInstance
        .get('/orders', {
          params: {
            page,
            limit: 15,
            search: search || undefined,
            status: statusFilter || undefined,
          },
        })
        .then((r) => r.data),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      axiosInstance.patch(`/orders/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      pushToast({ title: 'Order status updated', variant: 'success' });
    },
  });

  const shipmentMutation = useMutation({
    mutationFn: () =>
      axiosInstance.post('/shipping/shipments', {
        orderId: selectedOrder!.id,
        carrier,
        trackingNumber,
        status: shipStatus,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      setSelectedOrder(null);
      pushToast({ title: 'Shipment updated & customer notified', variant: 'success' });
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Orders Management</h1>
      <DataTable
        data={data?.items || []}
        loading={isLoading}
        total={data?.meta.total || 0}
        page={page}
        limit={15}
        onPageChange={setPage}
        search={search}
        onSearchChange={setSearch}
        exportFilename="orders.csv"
        toolbarExtra={
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {[
              'pending',
              'confirmed',
              'processing',
              'shipped',
              'delivered',
              'cancelled',
              'refunded',
            ].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        }
        columns={[
          {
            key: 'orderNumber',
            header: 'Order #',
            render: (o) => <span className="font-semibold">{o.orderNumber}</span>,
            exportValue: (o) => o.orderNumber,
          },
          {
            key: 'customer',
            header: 'Customer',
            render: (o) => o.user?.email || '—',
            exportValue: (o) => o.user?.email || '',
          },
          {
            key: 'status',
            header: 'Order Status',
            render: (o) => (
              <Select
                value={o.status}
                onChange={(e) => statusMutation.mutate({ id: o.id, status: e.target.value })}
              >
                {[
                  'pending',
                  'confirmed',
                  'processing',
                  'shipped',
                  'delivered',
                  'cancelled',
                  'refunded',
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            ),
            exportValue: (o) => o.status,
          },
          {
            key: 'paymentStatus',
            header: 'Payment',
            render: (o) => (
              <Badge tone={o.paymentStatus === 'paid' ? 'success' : 'warning'}>
                {o.paymentStatus}
              </Badge>
            ),
            exportValue: (o) => o.paymentStatus,
          },
          {
            key: 'grandTotal',
            header: 'Total',
            render: (o) => `$${o.grandTotal}`,
            exportValue: (o) => o.grandTotal,
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (o) => (
              <Button size="sm" variant="outline" onClick={() => setSelectedOrder(o)}>
                Details / Ship
              </Button>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Order ${selectedOrder?.orderNumber}`}
        maxWidth="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b text-left text-xs text-slate-500">
                  <th className="py-2">Product</th>
                  <th className="py-2">SKU</th>
                  <th className="py-2">Qty</th>
                  <th className="py-2">Total</th>
                </tr>
              </thead>
              <tbody>
                {selectedOrder.items.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2">
                      {item.productName} ({item.variantName})
                    </td>
                    <td className="py-2">{item.sku}</td>
                    <td className="py-2">{item.quantity}</td>
                    <td className="py-2">${item.lineTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Input label="Carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
              <Input
                label="Tracking #"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
              />
              <Select
                label="Shipment Status"
                value={shipStatus}
                onChange={(e) => setShipStatus(e.target.value)}
              >
                <option value="packed">Packed</option>
                <option value="in_transit">In Transit</option>
                <option value="out_for_delivery">Out for Delivery</option>
                <option value="delivered">Delivered</option>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => window.open(`/api/v1/orders/${selectedOrder.id}/invoice`, '_blank')}
              >
                View Invoice
              </Button>
              <Button
                onClick={() => shipmentMutation.mutate()}
                loading={shipmentMutation.isPending}
              >
                Save Shipment
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function AdminCustomersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [detailCustomer, setDetailCustomer] = useState<(UserProfile & { orders?: Order[] }) | null>(
    null,
  );
  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<PaginatedResponse<UserProfile>>({
    queryKey: ['admin', 'customers', { page, search }],
    queryFn: () =>
      axiosInstance
        .get('/users', { params: { page, limit: 15, search: search || undefined } })
        .then((r) => r.data),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      axiosInstance.patch(`/users/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] });
      pushToast({ title: 'Customer status updated', variant: 'success' });
    },
  });

  const openDetails = async (id: string) => {
    const res = await axiosInstance.get(`/users/${id}`);
    setDetailCustomer(res.data);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Customer Management</h1>
      <DataTable
        data={data?.items || []}
        loading={isLoading}
        total={data?.meta.total || 0}
        page={page}
        limit={15}
        onPageChange={setPage}
        search={search}
        onSearchChange={setSearch}
        exportFilename="customers.csv"
        columns={[
          {
            key: 'name',
            header: 'Name',
            render: (u) => `${u.firstName} ${u.lastName}`,
            exportValue: (u) => `${u.firstName} ${u.lastName}`,
          },
          { key: 'email', header: 'Email', render: (u) => u.email, exportValue: (u) => u.email },
          {
            key: 'status',
            header: 'Status',
            render: (u) => (
              <Select
                value={u.status}
                onChange={(e) => statusMutation.mutate({ id: u.id, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </Select>
            ),
            exportValue: (u) => u.status,
          },
          { key: 'verified', header: 'Verified', render: (u) => (u.emailVerified ? 'Yes' : 'No') },
          {
            key: 'actions',
            header: 'Actions',
            render: (u) => (
              <Button size="sm" variant="outline" onClick={() => openDetails(u.id)}>
                View History
              </Button>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(detailCustomer)}
        onClose={() => setDetailCustomer(null)}
        title={
          detailCustomer ? `${detailCustomer.firstName} ${detailCustomer.lastName}` : 'Customer'
        }
        maxWidth="max-w-xl"
      >
        {detailCustomer && (
          <div className="space-y-3 text-sm">
            <p>Email: {detailCustomer.email}</p>
            <h4 className="font-semibold pt-2">Recent Orders</h4>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b text-left text-xs text-slate-500">
                  <th className="py-1.5">Order #</th>
                  <th className="py-1.5">Status</th>
                  <th className="py-1.5">Total</th>
                </tr>
              </thead>
              <tbody>
                {(detailCustomer.orders || []).map((o) => (
                  <tr key={o.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-1.5">{o.orderNumber}</td>
                    <td className="py-1.5">{o.status}</td>
                    <td className="py-1.5">${o.grandTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
