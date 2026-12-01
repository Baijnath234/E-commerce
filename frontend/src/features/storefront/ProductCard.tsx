import React from 'react';
import { Link } from '@tanstack/react-router';
import { Heart, ShoppingCart } from 'lucide-react';
import type { Product } from '@/api/types';
import { Badge, RatingStars } from '@/ui-kit';

export function ProductCard({
  product,
  onAddToCart,
  onToggleWishlist,
  wishlisted,
}: {
  product: Product;
  onAddToCart?: (product: Product) => void;
  onToggleWishlist?: (productId: string) => void;
  wishlisted?: boolean;
}) {
  const primaryImg = product.images?.find((i) => i.isPrimary) || product.images?.[0];
  const price = Number(product.basePrice);
  const compare = product.compareAtPrice ? Number(product.compareAtPrice) : null;
  const discountPct =
    compare && compare > price ? Math.round(((compare - price) / compare) * 100) : 0;
  const totalAvailable = (product.variants || []).reduce(
    (sum, v) =>
      sum + Math.max(0, (v.inventory?.quantityOnHand || 0) - (v.inventory?.quantityReserved || 0)),
    0,
  );

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-[#131221]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-50 dark:bg-[#1b192e]">
        <Link to="/products/$slug" params={{ slug: product.slug }} className="block h-full w-full">
          {primaryImg ? (
            <img
              src={primaryImg.url}
              alt={primaryImg.altText || product.name}
              className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              No image
            </div>
          )}
        </Link>

        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {discountPct > 0 && (
            <span className="rounded-full bg-[#632ce5] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
              -{discountPct}%
            </span>
          )}
          {totalAvailable === 0 && <Badge tone="warning">Out of stock</Badge>}
        </div>

        {onToggleWishlist && (
          <button
            type="button"
            aria-label="Toggle wishlist"
            onClick={() => onToggleWishlist(product.id)}
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/95 text-slate-700 shadow-xs transition hover:scale-105 dark:border-slate-700 dark:bg-[#1e1c33] dark:text-slate-200 cursor-pointer"
          >
            <Heart className={`h-4 w-4 ${wishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-3">
        {product.brand && (
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {product.brand.name}
          </span>
        )}
        <Link
          to="/products/$slug"
          params={{ slug: product.slug }}
          className="mt-0.5 line-clamp-1 text-sm font-bold text-slate-900 transition-colors hover:text-[#632ce5] dark:text-white dark:hover:text-[#a78bfa]"
        >
          {product.name}
        </Link>

        <div className="mt-1.5">
          <RatingStars rating={Number(product.ratingAvg || 0)} count={product.reviewCount} />
        </div>

        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-lg font-extrabold text-slate-900 dark:text-white">
            ${price.toFixed(2)}
          </span>
          {compare && compare > price && (
            <span className="text-xs text-slate-400 line-through">${compare.toFixed(2)}</span>
          )}
        </div>

        {onAddToCart && (
          <button
            type="button"
            disabled={totalAvailable === 0}
            onClick={() => onAddToCart(product)}
            aria-label={`Add ${product.name} to cart`}
            className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#632ce5] px-4 text-xs font-bold text-white transition-colors hover:bg-[#5220cc] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>{totalAvailable === 0 ? 'Out of Stock' : 'Add to Cart'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
