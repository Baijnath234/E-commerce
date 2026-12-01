import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Heart, ShoppingBag } from 'lucide-react';
import { apiClient, axiosInstance } from '@/api/client';
import { useAuthStore } from '@/stores/auth.store';
import { useCartStore } from '@/stores/cart.store';
import { useToastStore } from '@/stores/toast.store';
import { Badge, Button, ErrorState, Input, RatingStars, Skeleton, Textarea } from '@/ui-kit';
import { ProductCard } from './ProductCard';

export function ProductDetailPage() {
  const { slug } = useParams({ strict: false }) as { slug: string };
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const { user } = useAuthStore();
  const { addGuestItem, openDrawer } = useCartStore();
  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();

  const {
    data: product,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => apiClient.products.slug._slug(slug).$get(),
  });

  const { data: reviews } = useQuery({
    queryKey: ['reviews', product?.id],
    queryFn: () => axiosInstance.get(`/products/${product!.id}/reviews`).then((r) => r.data),
    enabled: Boolean(product?.id),
  });

  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedVariantId('');
  }, [slug]);

  useEffect(() => {
    if (product?.variants?.length && !selectedVariantId) {
      setSelectedVariantId(product.variants[0].id);
    }
    if (product) {
      document.title = product.metaTitle || `${product.name} | Aether Commerce`;
    }
  }, [product, selectedVariantId]);

  const sortedImages = useMemo(() => {
    const imgs = product?.images || [];
    return [...imgs].sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      return a.sortOrder - b.sortOrder;
    });
  }, [product?.images]);

  const addCartMutation = useMutation({
    mutationFn: (payload: { variantId: string; quantity: number }) =>
      axiosInstance.post('/cart/items', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      openDrawer();
      pushToast({ title: 'Added to cart', variant: 'success' });
    },
  });

  const wishlistMutation = useMutation({
    mutationFn: (productId: string) => axiosInstance.post(`/wishlist/${productId}`),
    onSuccess: () => pushToast({ title: 'Saved to wishlist', variant: 'success' }),
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      axiosInstance.post(`/products/${product!.id}/reviews`, {
        rating,
        title: reviewTitle,
        comment: reviewComment,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews', product?.id] });
      queryClient.invalidateQueries({ queryKey: ['product', slug] });
      setReviewTitle('');
      setReviewComment('');
      pushToast({ title: 'Review submitted', variant: 'success' });
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 grid gap-8 md:grid-cols-2">
        <Skeleton className="h-96 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }
  if (isError || !product) return <ErrorState onRetry={() => refetch()} />;

  const variant =
    product.variants?.find((v) => v.id === selectedVariantId) || product.variants?.[0];
  const available = variant
    ? Math.max(
        0,
        (variant.inventory?.quantityOnHand || 0) - (variant.inventory?.quantityReserved || 0),
      )
    : 0;
  const safeImageIdx =
    sortedImages.length > 0 ? Math.min(selectedImageIdx, sortedImages.length - 1) : 0;
  const activeImage = sortedImages[safeImageIdx] || sortedImages[0];

  const handleAdd = () => {
    if (!variant) return;
    if (user) {
      addCartMutation.mutate({ variantId: variant.id, quantity });
    } else {
      addGuestItem({
        variantId: variant.id,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        variantName: variant.name,
        sku: variant.sku,
        price: Number(variant.price),
        imageUrl: activeImage?.url,
        quantity,
      });
      openDrawer();
      pushToast({ title: 'Added to cart', variant: 'success' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-16">
      <div className="grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div className="space-y-4">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
            {activeImage ? (
              <img
                src={activeImage.url}
                alt={activeImage.altText || product.name}
                className="h-full w-full object-contain p-4"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400">No image</div>
            )}

            {sortedImages.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() =>
                    setSelectedImageIdx(
                      (prev) => (prev - 1 + sortedImages.length) % sortedImages.length,
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-sm hover:bg-white dark:bg-slate-900/90 dark:text-slate-100 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => setSelectedImageIdx((prev) => (prev + 1) % sortedImages.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-sm hover:bg-white dark:bg-slate-900/90 dark:text-slate-100 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-semibold text-white">
                  {safeImageIdx + 1} / {sortedImages.length}
                </span>
              </>
            )}
          </div>

          {sortedImages.length > 1 && (
            <div className="flex flex-wrap gap-3">
              {sortedImages.map((img, idx) => (
                <button
                  key={img.id || `${img.url}-${idx}`}
                  type="button"
                  aria-label={`View image ${idx + 1}`}
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`h-20 w-20 overflow-hidden rounded-xl border-2 bg-slate-50 dark:bg-slate-900 transition cursor-pointer ${
                    safeImageIdx === idx
                      ? 'border-[#632ce5] ring-2 ring-[#632ce5]/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.altText || product.name}
                    className="h-full w-full object-contain p-1"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="space-y-6">
          <div>
            {product.brand && (
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                {product.brand.name}
              </p>
            )}
            <h1 className="mt-1 text-3xl font-bold tracking-tight">{product.name}</h1>
            <div className="mt-2 flex items-center gap-4">
              <RatingStars rating={Number(product.ratingAvg || 0)} count={product.reviewCount} />
              <span className="text-xs text-slate-500">SKU: {variant?.sku || product.sku}</span>
            </div>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold">
              ${Number(variant?.price || product.basePrice).toFixed(2)}
            </span>
            {product.compareAtPrice && (
              <span className="text-lg text-slate-400 line-through">
                ${Number(product.compareAtPrice).toFixed(2)}
              </span>
            )}
            <Badge tone={available > 0 ? 'success' : 'danger'}>
              {available > 0 ? `${available} in stock` : 'Out of stock'}
            </Badge>
          </div>

          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {product.description}
          </p>

          {/* Variant selector */}
          {product.variants?.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Variant / Option</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`rounded-lg border px-3.5 py-2 text-sm font-medium cursor-pointer ${
                      variant?.id === v.id
                        ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {v.name} — ${Number(v.price).toFixed(2)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Add to cart row */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <input
              type="number"
              min={1}
              max={Math.max(1, available)}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              aria-label="Quantity"
              className="h-11 w-20 rounded-lg border border-slate-300 px-3 text-center dark:border-slate-700 dark:bg-slate-900"
            />
            <Button size="lg" disabled={available === 0} onClick={handleAdd} className="flex-1">
              <ShoppingBag className="h-4 w-4" />
              Add to Cart
            </Button>
            {user && (
              <Button
                size="lg"
                variant="outline"
                onClick={() => wishlistMutation.mutate(product.id)}
                aria-label="Save to wishlist"
              >
                <Heart className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="border-t border-slate-200 pt-10 dark:border-slate-800 grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-xl font-bold">Customer Reviews ({product.reviewCount})</h2>
          {(reviews?.items || []).length === 0 ? (
            <p className="text-sm text-slate-500">
              No reviews yet. Be the first to review this product.
            </p>
          ) : (
            (
              reviews.items as Array<{
                id: string;
                rating: number;
                title?: string;
                comment: string;
                isVerifiedPurchase: boolean;
                user?: { firstName: string; lastName: string };
              }>
            ).map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex items-center justify-between">
                  <RatingStars rating={rev.rating} />
                  {rev.isVerifiedPurchase && <Badge tone="success">Verified Purchase</Badge>}
                </div>
                {rev.title && <p className="mt-2 font-semibold text-sm">{rev.title}</p>}
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>
                <p className="mt-2 text-xs text-slate-400">
                  {rev.user ? `${rev.user.firstName} ${rev.user.lastName}` : 'Customer'}
                </p>
              </div>
            ))
          )}
        </div>

        {user && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reviewMutation.mutate();
            }}
            className="rounded-xl border border-slate-200 p-6 space-y-4 h-fit dark:border-slate-800"
          >
            <h3 className="font-semibold">Write a Review</h3>
            <div>
              <label className="text-sm font-medium">Rating</label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-900"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Headline"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="Summary of your experience"
            />
            <Textarea
              label="Review"
              required
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="What stood out about build quality or performance?"
            />
            <Button type="submit" loading={reviewMutation.isPending}>
              Submit Review
            </Button>
          </form>
        )}
      </section>

      {/* Related Products */}
      {product.relatedProducts && product.relatedProducts.length > 0 && (
        <section className="border-t border-slate-200 pt-10 dark:border-slate-800">
          <h2 className="text-xl font-bold mb-6">Related Products</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {product.relatedProducts.map((rp) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
