import React, { useState } from 'react';
import { useSearch } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, axiosInstance } from '@/api/client';
import type { Product } from '@/api/types';
import { useAuthStore } from '@/stores/auth.store';
import { useCartStore } from '@/stores/cart.store';
import { useToastStore } from '@/stores/toast.store';
import { Button, EmptyState, ErrorState, Input, Select, Skeleton } from '@/ui-kit';
import { ProductCard } from './ProductCard';
import { useWebWishlist } from './useWishlist';

export function ProductCatalogPage() {
  const searchParams = useSearch({ strict: false }) as {
    q?: string;
    categorySlug?: string;
    featured?: string;
    trending?: string;
  };
  const [search, setSearch] = useState(searchParams.q || '');
  const [categorySlug, setCategorySlug] = useState(searchParams.categorySlug || '');
  const [brandId, setBrandId] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [inStock, setInStock] = useState(false);
  const [page, setPage] = useState(1);

  const { user } = useAuthStore();
  const { addGuestItem, openDrawer } = useCartStore();
  const { isWishlisted, toggleWishlist } = useWebWishlist();
  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiClient.categories.$get({ query: { limit: 50 } }),
  });

  const { data: brands } = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiClient.brands.$get({ query: { limit: 50 } }),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [
      'products',
      'catalog',
      {
        page,
        search,
        categorySlug,
        brandId,
        minPrice,
        maxPrice,
        sortBy,
        sortOrder,
        inStock,
        featured: searchParams.featured,
        trending: searchParams.trending,
      },
    ],
    queryFn: () =>
      apiClient.products.$get({
        query: {
          page,
          limit: 12,
          search: search || undefined,
          categorySlug: categorySlug || undefined,
          brandId: brandId || undefined,
          minPrice: minPrice ? Number(minPrice) : undefined,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          featured: searchParams.featured,
          trending: searchParams.trending,
          inStock: inStock ? 'true' : undefined,
          sortBy,
          sortOrder,
        },
      }),
  });

  const addCartMutation = useMutation({
    mutationFn: (variantId: string) =>
      axiosInstance.post('/cart/items', { variantId, quantity: 1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      openDrawer();
      pushToast({ title: 'Added to cart', variant: 'success' });
    },
  });

  const handleAdd = (product: Product) => {
    const v = product.variants?.[0];
    if (!v) return;
    if (user) {
      addCartMutation.mutate(v.id);
    } else {
      addGuestItem({
        variantId: v.id,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        variantName: v.name,
        sku: v.sku,
        price: Number(v.price),
        imageUrl: product.images?.[0]?.url,
        quantity: 1,
      });
      openDrawer();
      pushToast({ title: 'Added to cart', variant: 'success' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Product Catalog</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Filter by category, brand, price range, and real-time availability.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            aria-label="Sort products"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [col, ord] = e.target.value.split(':') as [string, 'ASC' | 'DESC'];
              setSortBy(col);
              setSortOrder(ord);
            }}
          >
            <option value="createdAt:DESC">Newest First</option>
            <option value="price:ASC">Price: Low to High</option>
            <option value="price:DESC">Price: High to Low</option>
            <option value="salesCount:DESC">Best Selling</option>
            <option value="ratingAvg:DESC">Top Rated</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        {/* Filters Sidebar */}
        <aside className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 h-fit dark:border-slate-800 dark:bg-slate-900">
          <Input
            label="Search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Keywords or SKU..."
          />
          <Select
            label="Category"
            value={categorySlug}
            onChange={(e) => {
              setCategorySlug(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {(categories?.items || []).map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            label="Brand"
            value={brandId}
            onChange={(e) => {
              setBrandId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Brands</option>
            {(brands?.items || []).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Min $"
              type="number"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
            <Input
              label="Max $"
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
            />
            In stock only
          </label>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => {
              setSearch('');
              setCategorySlug('');
              setBrandId('');
              setMinPrice('');
              setMaxPrice('');
              setInStock(false);
              setPage(1);
            }}
          >
            Reset Filters
          </Button>
        </aside>

        {/* Grid */}
        <div>
          {isLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 w-full rounded-2xl" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} />
          ) : (data?.items || []).length === 0 ? (
            <EmptyState title="No products match your filters" />
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {data!.items.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onAddToCart={handleAdd}
                    onToggleWishlist={toggleWishlist}
                    wishlisted={isWishlisted(p.id)}
                  />
                ))}
              </div>
              {data!.meta.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <Button
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-sm">
                    Page {data!.meta.page} of {data!.meta.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    disabled={page >= data!.meta.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
