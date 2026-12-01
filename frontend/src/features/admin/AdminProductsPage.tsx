import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ImagePlus, Link2, Plus, Star, Trash2, Upload } from 'lucide-react';
import { apiClient, axiosInstance } from '@/api/client';
import type { Brand, Category, PaginatedResponse, Product, ProductImage } from '@/api/types';
import { useToastStore } from '@/stores/toast.store';
import { Badge, Button, ConfirmDialog, DataTable, Input, Modal, Select, Textarea } from '@/ui-kit';

interface ProductImageDraft {
  url: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
}

function sortImages<T extends { isPrimary: boolean; sortOrder: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return a.sortOrder - b.sortOrder;
  });
}

function toDraftImages(images?: ProductImage[]): ProductImageDraft[] {
  const sorted = sortImages(images || []);
  return sorted.map((img, idx) => ({
    url: img.url,
    altText: img.altText || '',
    isPrimary: idx === 0 ? true : img.isPrimary,
    sortOrder: idx,
  }));
}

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

  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);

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
    images: [] as ProductImageDraft[],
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
    setImageUrlInput('');
    setImageError(null);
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
      images: [],
      initialStock: '25',
      isFeatured: false,
      isTrending: false,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setImageUrlInput('');
    setImageError(null);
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
      images: toDraftImages(p.images),
      initialStock: '0',
      isFeatured: p.isFeatured,
      isTrending: p.isTrending,
    });
    setModalOpen(true);
  };

  const appendImageUrls = (urls: string[]) => {
    setForm((prev) => {
      const existingSet = new Set(prev.images.map((i) => i.url));
      const fresh = urls.filter((u) => !existingSet.has(u));
      if (fresh.length === 0) return prev;
      const hasPrimary = prev.images.some((i) => i.isPrimary);
      const next = [
        ...prev.images,
        ...fresh.map((url, idx) => ({
          url,
          altText: prev.name || '',
          isPrimary: !hasPrimary && idx === 0,
          sortOrder: prev.images.length + idx,
        })),
      ];
      return { ...prev, images: next };
    });
  };

  const setPrimaryImage = (targetIdx: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img, idx) => ({ ...img, isPrimary: idx === targetIdx })),
    }));
  };

  const moveImage = (idx: number, delta: -1 | 1) => {
    setForm((prev) => {
      const nextIdx = idx + delta;
      if (nextIdx < 0 || nextIdx >= prev.images.length) return prev;
      const reordered = [...prev.images];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(nextIdx, 0, moved);
      return {
        ...prev,
        images: reordered.map((img, order) => ({ ...img, sortOrder: order })),
      };
    });
  };

  const removeImage = (targetIdx: number) => {
    setForm((prev) => {
      const filtered = prev.images.filter((_, idx) => idx !== targetIdx);
      const hasPrimary = filtered.some((img) => img.isPrimary);
      return {
        ...prev,
        images: filtered.map((img, idx) => ({
          ...img,
          isPrimary: hasPrimary ? img.isPrimary : idx === 0,
          sortOrder: idx,
        })),
      };
    });
  };

  const updateAltText = (targetIdx: number, altText: string) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img, idx) => (idx === targetIdx ? { ...img, altText } : img)),
    }));
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) {
      setImageError('Please enter an image URL.');
      return;
    }
    if (!/^https?:\/\/.+/i.test(trimmed) && !trimmed.startsWith('/uploads/')) {
      setImageError('URL must start with https://, http://, or /uploads/');
      return;
    }
    if (form.images.some((img) => img.url === trimmed)) {
      setImageError('This image URL is already added.');
      return;
    }
    setImageError(null);
    appendImageUrls([trimmed]);
    setImageUrlInput('');
  };

  const handleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    setUploadingImages(true);
    setImageError(null);
    try {
      const fd = new FormData();
      for (const file of files) {
        fd.append('files', file);
      }
      const res = await axiosInstance.post<{ items: Array<{ url: string }> }>(
        '/uploads/images',
        fd,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        },
      );
      const uploadedUrls = (res.data?.items || []).map((item) => item.url).filter(Boolean);
      appendImageUrls(uploadedUrls);
      pushToast({
        title: `Uploaded ${uploadedUrls.length} image${uploadedUrls.length === 1 ? '' : 's'}`,
        variant: 'success',
      });
    } catch {
      setImageError('Upload failed. Ensure valid JPG/PNG/WEBP/GIF images up to 5MB each.');
      pushToast({ title: 'Image upload failed', variant: 'error' });
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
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
        images: form.images.map((img, idx) => ({
          url: img.url,
          altText: img.altText.trim() || form.name,
          isPrimary: img.isPrimary,
          sortOrder: idx,
        })),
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
            render: (p) => {
              const thumb = sortImages(p.images || [])[0]?.url;
              return (
                <div className="flex items-center gap-2.5">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={p.name}
                      className="h-8 w-8 rounded-md border border-slate-200 object-cover dark:border-slate-700"
                    />
                  ) : null}
                  <div>
                    <span className="font-medium">{p.name}</span>
                    {(p.images?.length || 0) > 1 && (
                      <span className="ml-2 text-[11px] text-slate-400">
                        ({p.images.length} photos)
                      </span>
                    )}
                  </div>
                </div>
              );
            },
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
        maxWidth="max-w-3xl"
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
                <td className="py-2.5 pr-4 font-medium">Brand &amp; Category</td>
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
                <td className="py-2.5 pr-4 font-medium">Status &amp; Flags</td>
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
                <td className="py-2.5 pr-4 font-medium align-top">
                  Product Images ({form.images.length})
                </td>
                <td className="py-2.5 space-y-3">
                  {/* Option 1: Upload multiple files from device */}
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/40">
                    <label
                      htmlFor="product-images-upload"
                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#632ce5] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#5120c7]"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{uploadingImages ? 'Uploading...' : 'Choose Files'}</span>
                    </label>
                    <input
                      id="product-images-upload"
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingImages}
                      onChange={handleFilesUpload}
                      className="sr-only"
                    />
                    <span className="text-xs text-slate-500">
                      Select one or more JPG, PNG, WEBP, or GIF images (max 5MB each).
                    </span>
                  </div>

                  {/* Option 2: Add image by URL */}
                  <div className="flex gap-2">
                    <Input
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddImageUrl();
                        }
                      }}
                      placeholder="https://example.com/image.jpg"
                      aria-label="Image URL"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddImageUrl}
                      className="shrink-0"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Add URL
                    </Button>
                  </div>

                  {imageError && <p className="text-xs font-medium text-rose-500">{imageError}</p>}

                  {/* Manage multi-image gallery */}
                  {form.images.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 pt-1">
                      {form.images.map((img, idx) => (
                        <div
                          key={`${img.url}-${idx}`}
                          className={`rounded-xl border p-2 space-y-2 ${
                            img.isPrimary
                              ? 'border-[#632ce5] bg-violet-50/40 dark:bg-violet-950/20'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="relative h-24 w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                            <img
                              src={img.url}
                              alt={img.altText || form.name || `Image ${idx + 1}`}
                              className="h-full w-full object-contain p-1"
                            />
                            {img.isPrimary && (
                              <span className="absolute left-1.5 top-1.5 rounded-full bg-[#632ce5] px-2 py-0.5 text-[10px] font-bold text-white">
                                Primary
                              </span>
                            )}
                          </div>

                          <Input
                            value={img.altText}
                            onChange={(e) => updateAltText(idx, e.target.value)}
                            placeholder="Alt text"
                            aria-label={`Alt text for image ${idx + 1}`}
                            className="h-7 text-xs"
                          />

                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveImage(idx, -1)}
                                aria-label={`Move image ${idx + 1} left`}
                                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                              >
                                <ArrowLeft className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === form.images.length - 1}
                                onClick={() => moveImage(idx, 1)}
                                aria-label={`Move image ${idx + 1} right`}
                                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                              >
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              {!img.isPrimary && (
                                <button
                                  type="button"
                                  onClick={() => setPrimaryImage(idx)}
                                  aria-label={`Set image ${idx + 1} as primary`}
                                  title="Set as primary"
                                  className="rounded border border-slate-200 p-1 text-amber-500 hover:bg-amber-50 dark:border-slate-700 cursor-pointer"
                                >
                                  <Star className="h-3 w-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => removeImage(idx)}
                                aria-label={`Remove image ${idx + 1}`}
                                title="Remove image"
                                className="rounded border border-slate-200 p-1 text-rose-500 hover:bg-rose-50 dark:border-slate-700 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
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
            <Button type="submit" loading={saveMutation.isPending} disabled={uploadingImages}>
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
