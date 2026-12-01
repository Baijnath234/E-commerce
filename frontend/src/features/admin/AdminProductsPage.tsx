import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Upload } from 'lucide-react';
import { apiClient, axiosInstance } from '@/api/client';
import type { Brand, Category, PaginatedResponse, Product } from '@/api/types';
import { useToastStore } from '@/stores/toast.store';
import { Badge, Button, ConfirmDialog, DataTable, Input, Modal, Select, Textarea } from '@/ui-kit';

export function AdminProductsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('sku,name,basePrice,description\n');

  const [form, setForm] = useState({
    name: '',
    sku: '',
    basePrice: '99.00',
    compareAtPrice: '',
    brandId: '',
    categoryId: '',
    status: 'active',
    shortDescription: '',
    description: '',
    imageUrl: '',
    initialStock: '25',
    isFeatured: false,
    isTrending: false,
  });

  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<PaginatedResponse<Product>>({
    queryKey: ['admin', 'products', { page, search, sortBy, sortOrder }],
    queryFn: () =>
      axiosInstance
        .get('/products/admin', {
          params: { page, limit: 15, search: search || undefined, sortBy, sortOrder },
        })
        .then((r) => r.data),
  });

  const { data: brands } = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiClient.brands.$get({ query: { limit: 100 } }),
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiClient.categories.$get({ query: { limit: 100 } }),
  });

  const openCreate = () => {
    setEditingProduct(null);
    setForm({
      name: '',
      sku: '',
      basePrice: '99.00',
      compareAtPrice: '',
      brandId: '',
      categoryId: '',
      status: 'active',
      shortDescription: '',
      description: '',
      imageUrl: '',
      initialStock: '25',
      isFeatured: false,
      isTrending: false,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setForm({
      name: p.name,
      sku: p.sku,
      basePrice: p.basePrice,
      compareAtPrice: p.compareAtPrice || '',
      brandId: p.brandId || '',
      categoryId: p.productCategories?.[0]?.categoryId || '',
      status: p.status,
      shortDescription: p.shortDescription || '',
      description: p.description,
      imageUrl: p.images?.[0]?.url || '',
      initialStock: '0',
      isFeatured: p.isFeatured,
      isTrending: p.isTrending,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name,
        sku: form.sku,
        basePrice: Number(form.basePrice),
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        brandId: form.brandId || null,
        categoryIds: form.categoryId ? [form.categoryId] : [],
        status: form.status,
        shortDescription: form.shortDescription,
        description: form.description || form.name,
        isFeatured: form.isFeatured,
        isTrending: form.isTrending,
        images: form.imageUrl ? [{ url: form.imageUrl, isPrimary: true }] : [],
        ...(editingProduct
          ? {}
          : {
              variants: [
                {
                  sku: `${form.sku}-STD`,
                  name: 'Standard',
                  price: Number(form.basePrice),
                  initialStock: Number(form.initialStock) || 0,
                },
              ],
            }),
      };
      if (editingProduct) {
        return axiosInstance.patch(`/products/${editingProduct.id}`, payload);
      }
      return axiosInstance.post('/products', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      setModalOpen(false);
      pushToast({
        title: editingProduct ? 'Product updated' : 'Product created',
        variant: 'success',
      });
    },
    onError: () => pushToast({ title: 'Failed to save product', variant: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => axiosInstance.delete(`/products/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      setDeleteTarget(null);
      pushToast({ title: 'Product deleted', variant: 'success' });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids: string[]) => axiosInstance.post('/products/bulk-delete', { ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      pushToast({ title: 'Selected products deleted', variant: 'success' });
    },
  });

  const importMutation = useMutation({
    mutationFn: () => axiosInstance.post('/products/admin/import/csv', { csv: csvText }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      setImportModalOpen(false);
      pushToast({ title: `Imported ${res.data.importedCount} products`, variant: 'success' });
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    const res = await axiosInstance.post('/uploads/image', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    setForm((prev) => ({ ...prev, imageUrl: res.data.url }));
    pushToast({ title: 'Image uploaded', variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Products Management</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setImportModalOpen(true)}>
            <Upload className="h-4 w-4" /> Bulk CSV Import
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" /> New Product
          </Button>
        </div>
      </div>

      <DataTable
        data={data?.items || []}
        loading={isLoading}
        total={data?.meta.total || 0}
        page={page}
        limit={15}
        onPageChange={setPage}
        search={search}
        onSearchChange={(q) => {
          setSearch(q);
          setPage(1);
        }}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortChange={(col, ord) => {
          setSortBy(col);
          setSortOrder(ord);
        }}
        exportFilename="products-catalog.csv"
        bulkActions={[
          {
            label: 'Delete Selected',
            variant: 'danger',
            onAction: (ids) => bulkDeleteMutation.mutate(ids),
          },
        ]}
        columns={[
          {
            key: 'sku',
            header: 'SKU',
            render: (p) => <code className="text-xs">{p.sku}</code>,
            exportValue: (p) => p.sku,
          },
          {
            key: 'name',
            header: 'Product Name',
            sortable: true,
            render: (p) => <span className="font-medium">{p.name}</span>,
            exportValue: (p) => p.name,
          },
          {
            key: 'brand',
            header: 'Brand',
            render: (p) => p.brand?.name || '—',
            exportValue: (p) => p.brand?.name || '',
          },
          {
            key: 'basePrice',
            header: 'Price',
            sortable: true,
            render: (p) => `$${p.basePrice}`,
            exportValue: (p) => p.basePrice,
          },
          {
            key: 'stock',
            header: 'Available Stock',
            render: (p) =>
              (p.variants || []).reduce(
                (s, v) =>
                  s +
                  Math.max(
                    0,
                    (v.inventory?.quantityOnHand || 0) - (v.inventory?.quantityReserved || 0),
                  ),
                0,
              ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (p) => (
              <Badge tone={p.status === 'active' ? 'success' : 'warning'}>{p.status}</Badge>
            ),
            exportValue: (p) => p.status,
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (p) => (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
                  Edit
                </Button>
                <Button size="sm" variant="danger" onClick={() => setDeleteTarget(p)}>
                  Delete
                </Button>
              </div>
            ),
          },
        ]}
      />

      {/* Structured Tabular Form Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? `Edit ${editingProduct.name}` : 'Create Product'}
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
        >
          <table className="w-full text-sm border-collapse">
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="py-2.5 pr-4 font-medium w-40">Product Name</td>
                <td className="py-2.5">
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">SKU</td>
                <td className="py-2.5">
                  <Input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  />
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Pricing ($)</td>
                <td className="py-2.5 grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    required
                    value={form.basePrice}
                    onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                  />
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="Compare at"
                    value={form.compareAtPrice}
                    onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
                  />
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Brand & Category</td>
                <td className="py-2.5 grid grid-cols-2 gap-2">
                  <Select
                    value={form.brandId}
                    onChange={(e) => setForm({ ...form, brandId: e.target.value })}
                  >
                    <option value="">No Brand</option>
                    {(brands?.items || []).map((b: Brand) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  >
                    <option value="">No Category</option>
                    {(categories?.items || []).map((c: Category) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Status & Flags</td>
                <td className="py-2.5 flex flex-wrap items-center gap-4">
                  <Select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </Select>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    />
                    Featured
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={form.isTrending}
                      onChange={(e) => setForm({ ...form, isTrending: e.target.checked })}
                    />
                    Trending
                  </label>
                </td>
              </tr>
              {!editingProduct && (
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Initial Stock</td>
                  <td className="py-2.5">
                    <Input
                      type="number"
                      min={0}
                      value={form.initialStock}
                      onChange={(e) => setForm({ ...form, initialStock: e.target.value })}
                    />
                  </td>
                </tr>
              )}
              <tr>
                <td className="py-2.5 pr-4 font-medium">Image URL / Upload</td>
                <td className="py-2.5 space-y-2">
                  <Input
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://... or upload below"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="text-xs"
                  />
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Description</td>
                <td className="py-2.5">
                  <Textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </td>
              </tr>
            </tbody>
          </table>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              Save Product
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Bulk Import Products (CSV)"
      >
        <div className="space-y-3">
          <Textarea value={csvText} onChange={(e) => setCsvText(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setImportModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={importMutation.isPending} onClick={() => importMutation.mutate()}>
              Import CSV
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        description={`Soft-delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
