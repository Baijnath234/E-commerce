import React, { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Heart,
  Home,
  Laptop,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
  Watch,
} from 'lucide-react';
import { apiClient, axiosInstance } from '@/api/client';
import type { Category, Product, StorefrontSection } from '@/api/types';
import { useAuthStore } from '@/stores/auth.store';
import { useCartStore } from '@/stores/cart.store';
import { useToastStore } from '@/stores/toast.store';
import { Badge, Button, Skeleton } from '@/ui-kit';
import { ProductCard } from './ProductCard';
import { useStorefrontConfig } from './useStorefrontConfig';
import { useWebWishlist } from './useWishlist';

const CATEGORY_TINTS = [
  'from-sky-50 to-indigo-50 dark:from-[#1a1c33] dark:to-[#1f1c3d]',
  'from-violet-50 to-purple-50 dark:from-[#211938] dark:to-[#19162e]',
  'from-amber-50 to-orange-50 dark:from-[#261d19] dark:to-[#1b1726]',
  'from-rose-50 to-pink-50 dark:from-[#271828] dark:to-[#1a1728]',
  'from-emerald-50 to-teal-50 dark:from-[#162623] dark:to-[#171928]',
  'from-blue-50 to-cyan-50 dark:from-[#172133] dark:to-[#18182b]',
];

function getCategoryIcon(slugOrName: string) {
  const key = slugOrName.toLowerCase();
  if (key.includes('electr') || key.includes('tech') || key.includes('laptop')) {
    return <Laptop className="h-4 w-4 text-[#632ce5]" />;
  }
  if (key.includes('audio') || key.includes('head')) {
    return <Headphones className="h-4 w-4 text-[#632ce5]" />;
  }
  if (key.includes('home') || key.includes('living')) {
    return <Home className="h-4 w-4 text-[#632ce5]" />;
  }
  if (key.includes('watch') || key.includes('accessor')) {
    return <Watch className="h-4 w-4 text-[#632ce5]" />;
  }
  return <ShoppingBag className="h-4 w-4 text-[#632ce5]" />;
}

function NewsletterCard() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const pushToast = useToastStore((s) => s.push);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
    pushToast({ title: 'Subscribed to updates & offers', variant: 'success' });
  };

  return (
    <div className="flex h-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#632ce5] via-[#7c3aed] to-[#4c1d95] p-6 text-white shadow-md">
      <div>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
          <Mail className="h-6 w-6 text-white" />
        </div>
        <h3 className="mt-4 text-center text-lg font-extrabold leading-snug">
          Subscribe to Our Newsletter
        </h3>
        <p className="mt-1.5 text-center text-xs text-purple-100">
          Get the latest product drops, deals, and member offers.
        </p>

        <form onSubmit={handleSubmit} className="mt-5">
          <div className="flex items-center rounded-xl bg-white p-1 shadow-xs">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="w-full bg-transparent px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Subscribe"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#632ce5] text-white hover:bg-[#5120c7] cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
          {subscribed && (
            <p className="mt-2 text-center text-[11px] font-semibold text-emerald-200">
              Thank you for subscribing!
            </p>
          )}
        </form>
      </div>

      <div className="mt-6 flex items-center justify-center opacity-85">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10">
          <Sparkles className="h-8 w-8 text-amber-300" />
        </div>
      </div>
    </div>
  );
}

function DynamicCategoriesSection({ section }: { section: StorefrontSection }) {
  const maxItems = Number(section.settings.maxItems || 6);
  const selectedIds = (section.settings.selectedCategoryIds as string[]) || [];
  const viewAllLabel = (section.settings.viewAllLabel as string) || 'View All →';
  const viewAllUrl = (section.settings.viewAllUrl as string) || '/products';

  const { data: categoriesData } = useQuery({
    queryKey: ['categories', 'storefront'],
    queryFn: () => apiClient.categories.$get({ query: { limit: 50 } }),
  });

  const categories = (categoriesData?.items || [])
    .filter((c: Category) => (selectedIds.length > 0 ? selectedIds.includes(c.id) : c.isActive))
    .slice(0, maxItems);

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2
            className="text-xl font-extrabold tracking-tight"
            style={{ fontFamily: 'var(--sf-font-heading, inherit)' }}
          >
            {section.title || 'Top Categories'}
          </h2>
          {section.subtitle && <p className="mt-0.5 text-xs opacity-75">{section.subtitle}</p>}
        </div>
        <Link
          to={viewAllUrl as never}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#632ce5] hover:underline dark:text-[#a78bfa]"
        >
          <span>{viewAllLabel}</span>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {categories.map((cat, idx) => (
          <Link
            key={cat.id}
            to="/products"
            search={{ categorySlug: cat.slug }}
            className={`group relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-br ${CATEGORY_TINTS[idx % CATEGORY_TINTS.length]} p-4 text-center transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800`}
          >
            <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/80 text-slate-400 dark:bg-black/25">
              <Heart className="h-3 w-3" />
            </span>

            <div className="my-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/85 shadow-xs dark:bg-white/10 overflow-hidden">
              {cat.imageUrl ? (
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                getCategoryIcon(cat.slug || cat.name)
              )}
            </div>

            <span className="rounded-full bg-[#4c1d95] px-3 py-0.5 text-[11px] font-bold text-white shadow-xs">
              {cat.name}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function DynamicProductDisplaySection({
  section,
  includeNewsletter,
  onAddToCart,
  onToggleWishlist,
  isWishlisted,
}: {
  section: StorefrontSection;
  includeNewsletter?: boolean;
  onAddToCart: (p: Product) => void;
  onToggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
}) {
  const source = (section.settings.source as string) || 'featured';
  const maxItems = Number(section.settings.maxItems || 4);
  const columns = Number(section.settings.columns || 4);
  const categoryId = section.settings.categoryId as string | undefined;
  const viewMoreLabel = (section.settings.viewMoreLabel as string) || 'View All →';
  const viewMoreUrl = (section.settings.viewMoreUrl as string) || '/products';

  const queryParams: Record<string, string | number | undefined> = { limit: maxItems };
  if (source === 'featured') queryParams.featured = 'true';
  else if (source === 'trending') queryParams.trending = 'true';
  else if (source === 'best_sellers') {
    queryParams.sortBy = 'salesCount';
    queryParams.sortOrder = 'DESC';
  } else if (source === 'new_arrivals') {
    queryParams.sortBy = 'createdAt';
    queryParams.sortOrder = 'DESC';
  } else if (source === 'category' && categoryId) {
    queryParams.categoryId = categoryId;
  }

  const { data, isLoading } = useQuery({
    queryKey: ['products', 'section', section.id, queryParams],
    queryFn: () => apiClient.products.$get({ query: queryParams }),
  });

  const gridClass =
    columns === 2
      ? 'sm:grid-cols-2'
      : columns === 3
        ? 'sm:grid-cols-2 lg:grid-cols-3'
        : 'sm:grid-cols-2 lg:grid-cols-4';

  const productGrid = isLoading ? (
    <div className={`grid gap-4 ${gridClass}`}>
      {Array.from({ length: maxItems }).map((_, i) => (
        <Skeleton key={i} className="h-72 w-full rounded-2xl" />
      ))}
    </div>
  ) : (
    <div className={`grid gap-4 ${gridClass}`}>
      {(data?.items || []).map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onAddToCart={onAddToCart}
          onToggleWishlist={onToggleWishlist}
          wishlisted={isWishlisted(product.id)}
        />
      ))}
    </div>
  );

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2
            className="text-xl font-extrabold tracking-tight"
            style={{ fontFamily: 'var(--sf-font-heading, inherit)' }}
          >
            {section.title}
          </h2>
          {section.subtitle && <p className="mt-0.5 text-xs opacity-75">{section.subtitle}</p>}
        </div>
        <Link
          to={viewMoreUrl as never}
          className="text-xs font-bold text-[#632ce5] hover:underline dark:text-[#a78bfa]"
        >
          {viewMoreLabel}
        </Link>
      </div>

      {includeNewsletter ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-9">{productGrid}</div>
          <div className="xl:col-span-3">
            <NewsletterCard />
          </div>
        </div>
      ) : (
        productGrid
      )}
    </section>
  );
}

function DynamicHeroBentoSection({ section }: { section: StorefrontSection }) {
  const s = section.settings;
  const highlights = (s.highlights as Array<{ title: string; description: string }>) || [];
  const bgImage = s.imageUrl as string | undefined;
  const [slideIdx, setSlideIdx] = useState(0);

  const { data: miniFeatured } = useQuery({
    queryKey: ['products', 'hero-mini'],
    queryFn: () =>
      apiClient.products.$get({ query: { limit: 2, sortBy: 'salesCount', sortOrder: 'DESC' } }),
  });

  const miniCards = miniFeatured?.items || [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Main Hero Studio Card */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#ede9fe] via-[#ddd6fe] to-[#c4b5fd] p-8 sm:p-10 text-slate-900 dark:from-[#261b4d] dark:via-[#1b1536] dark:to-[#131026] dark:text-white xl:col-span-8 shadow-sm">
          {bgImage && (
            <img
              src={bgImage}
              alt={section.title}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
            />
          )}

          {/* Subtle ambient 3D-style violet spheres */}
          <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-[#7c3aed]/20 blur-2xl" />
          <div className="pointer-events-none absolute bottom-4 right-10 h-32 w-32 rounded-full bg-[#632ce5]/25 blur-xl" />

          <div className="relative flex min-h-[250px] flex-col justify-between">
            <div className="max-w-lg space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#632ce5] px-3 py-1 text-[11px] font-bold text-white shadow-xs">
                <Sparkles className="h-3 w-3" />
                {s.badgeText ? String(s.badgeText) : 'Limited Time Offer'}
              </span>

              <h1
                className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.5rem] leading-[1.15]"
                style={{ fontFamily: 'var(--sf-font-heading, inherit)' }}
              >
                {section.title}
              </h1>

              {section.subtitle && (
                <p className="text-sm sm:text-base font-medium text-slate-700 dark:text-purple-100/85">
                  {section.subtitle}
                </p>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <Link to={((s.primaryCtaUrl as string) || '/products') as never}>
                  <Button
                    size="lg"
                    className="rounded-full bg-[#4c1d95] px-6 font-bold text-white hover:bg-[#3b0764] dark:bg-[#7c4dff] dark:text-white dark:hover:bg-[#632ce5]"
                  >
                    <span>{s.primaryCtaLabel ? String(s.primaryCtaLabel) : 'Shop Now'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                {Boolean(s.secondaryCtaLabel) && (
                  <Link to={((s.secondaryCtaUrl as string) || '/products') as never}>
                    <Button
                      size="lg"
                      variant="outline"
                      className="rounded-full border-slate-400/60 bg-white/70 dark:bg-white/10"
                    >
                      {String(s.secondaryCtaLabel)}
                    </Button>
                  </Link>
                )}
              </div>
            </div>

            {highlights.length > 0 && (
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {highlights.map((h, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white/70 p-3.5 backdrop-blur-xs dark:bg-white/10"
                  >
                    <p className="text-xs font-bold">{h.title}</p>
                    <p className="text-[11px] opacity-80">{h.description}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between">
              <div className="flex gap-1.5">
                {[0, 1, 2].map((dot) => (
                  <button
                    key={dot}
                    type="button"
                    aria-label={`Slide ${dot + 1}`}
                    onClick={() => setSlideIdx(dot)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      slideIdx === dot
                        ? 'w-6 bg-[#632ce5] dark:bg-white'
                        : 'w-2 bg-slate-400/60 dark:bg-white/40'
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => setSlideIdx((prev) => (prev + 2) % 3)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-xs hover:bg-white cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % 3)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-xs hover:bg-white cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right 2 Stacked Mini Feature Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
          <Link
            to={miniCards[0] ? '/products/$slug' : '/products'}
            params={miniCards[0] ? { slug: miniCards[0].slug } : undefined}
            className="group relative flex items-center justify-between overflow-hidden rounded-3xl border border-slate-200/70 bg-gradient-to-br from-[#e0ecff] to-[#eef4ff] p-6 text-slate-900 transition hover:shadow-md dark:border-slate-800 dark:from-[#17213b] dark:to-[#13192b] dark:text-white"
          >
            <div className="max-w-[60%] space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                Top Pick
              </p>
              <h3 className="text-lg font-extrabold leading-tight line-clamp-2">
                {miniCards[0]?.name || 'Curated Audio & Gear'}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-900 shadow-xs dark:bg-white/15 dark:text-white">
                Shop Now <ArrowRight className="h-3 w-3" />
              </span>
            </div>
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/75 p-2 dark:bg-white/10">
              {miniCards[0]?.images?.[0]?.url ? (
                <img
                  src={miniCards[0].images[0].url}
                  alt={miniCards[0].name}
                  className="h-full w-full object-contain transition-transform group-hover:scale-105"
                />
              ) : (
                <Headphones className="h-10 w-10 text-slate-700 dark:text-sky-300" />
              )}
            </div>
          </Link>

          <Link
            to={miniCards[1] ? '/products/$slug' : '/products'}
            params={miniCards[1] ? { slug: miniCards[1].slug } : undefined}
            className="group relative flex items-center justify-between overflow-hidden rounded-3xl border border-slate-200/70 bg-gradient-to-br from-[#ffedd5] to-[#fff7ed] p-6 text-slate-900 transition hover:shadow-md dark:border-slate-800 dark:from-[#291d16] dark:to-[#1c161b] dark:text-white"
          >
            <div className="max-w-[60%] space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Best Seller
              </p>
              <h3 className="text-lg font-extrabold leading-tight line-clamp-2">
                {miniCards[1]?.name || 'Everyday Smart Tech'}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-900 shadow-xs dark:bg-white/15 dark:text-white">
                Shop Now <ArrowRight className="h-3 w-3" />
              </span>
            </div>
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/75 p-2 dark:bg-white/10">
              {miniCards[1]?.images?.[0]?.url ? (
                <img
                  src={miniCards[1].images[0].url}
                  alt={miniCards[1].name}
                  className="h-full w-full object-contain transition-transform group-hover:scale-105"
                />
              ) : (
                <Watch className="h-10 w-10 text-slate-700 dark:text-amber-300" />
              )}
            </div>
          </Link>
        </div>
      </div>

      {/* 4-Column Store Trust Bar */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-[#131221]">
        {[
          {
            icon: <Truck className="h-5 w-5 text-[#632ce5]" />,
            title: 'Free Shipping',
            sub: 'On orders over $100',
          },
          {
            icon: <ShieldCheck className="h-5 w-5 text-[#632ce5]" />,
            title: 'Secure Payments',
            sub: '100% Protected Checkout',
          },
          {
            icon: <Headphones className="h-5 w-5 text-[#632ce5]" />,
            title: '24/7 Support',
            sub: 'Dedicated help center',
          },
          {
            icon: <RefreshCw className="h-5 w-5 text-[#632ce5]" />,
            title: 'Easy Returns',
            sub: '30-day return window',
          },
        ].map((item) => (
          <div key={item.title} className="flex items-center gap-3 px-2 py-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f3effe] dark:bg-[#231d3d]">
              {item.icon}
            </div>
            <div>
              <p className="text-xs font-extrabold">{item.title}</p>
              <p className="text-[11px] opacity-70">{item.sub}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DynamicBannerOrPromoSection({ section }: { section: StorefrontSection }) {
  const s = section.settings;
  const bgImg = (s.imageUrl || s.backgroundImageUrl) as string | undefined;
  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-slate-200/80 p-7 sm:p-10 shadow-xs dark:border-slate-800"
      style={{
        backgroundColor: (s.backgroundColor as string) || 'var(--sf-surface, var(--bg-surface))',
        color: (s.textColor as string) || 'inherit',
      }}
    >
      {bgImg && (
        <img
          src={bgImg}
          alt={section.title}
          className="absolute inset-0 h-full w-full object-cover opacity-15"
        />
      )}
      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          {Boolean(s.badge) && <Badge tone="info">{String(s.badge)}</Badge>}
          <h2
            className="text-2xl sm:text-3xl font-extrabold"
            style={{ fontFamily: 'var(--sf-font-heading, inherit)' }}
          >
            {section.title}
          </h2>
          {section.subtitle && <p className="text-sm opacity-80">{section.subtitle}</p>}
          {Boolean(s.couponCode) && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#f3effe] px-3 py-1 text-xs font-bold text-[#632ce5] dark:bg-[#231d3d] dark:text-[#c4b5fd]">
              <Tag className="h-3.5 w-3.5" /> Use code: <code>{String(s.couponCode)}</code>
            </p>
          )}
        </div>
        {Boolean(s.ctaLabel) && (
          <Link to={((s.ctaUrl as string) || '/products') as never}>
            <Button size="lg" className="rounded-full bg-[#632ce5] text-white hover:bg-[#5120c7]">
              {String(s.ctaLabel)}
            </Button>
          </Link>
        )}
      </div>
    </section>
  );
}

export function HomePage() {
  const { user } = useAuthStore();
  const { addGuestItem, openDrawer } = useCartStore();
  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();
  const { data: sfConfig, isLoading } = useStorefrontConfig();
  const { isWishlisted, toggleWishlist } = useWebWishlist();

  const { data: sidebarCategories } = useQuery({
    queryKey: ['categories', 'sidebar'],
    queryFn: () => apiClient.categories.$get({ query: { limit: 12 } }),
  });

  const addCartMutation = useMutation({
    mutationFn: ({ variantId, quantity }: { variantId: string; quantity: number }) =>
      axiosInstance.post('/cart/items', { variantId, quantity }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      openDrawer();
      pushToast({ title: 'Added to cart', variant: 'success' });
    },
    onError: () => pushToast({ title: 'Could not add item to cart', variant: 'error' }),
  });

  const handleAddToCart = (product: Product) => {
    const firstVariant = product.variants?.[0];
    if (!firstVariant) return;
    if (user) {
      addCartMutation.mutate({ variantId: firstVariant.id, quantity: 1 });
    } else {
      addGuestItem({
        variantId: firstVariant.id,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        variantName: firstVariant.name,
        sku: firstVariant.sku,
        price: Number(firstVariant.price),
        imageUrl: product.images?.[0]?.url,
        quantity: 1,
      });
      openDrawer();
      pushToast({ title: 'Added to cart', variant: 'success' });
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 space-y-8">
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  const sections = [...(sfConfig?.sections || [])]
    .filter((s) => s.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const firstProductDisplayIdx = sections.findIndex((s) => s.type === 'product_display');
  const activeCategories = (sidebarCategories?.items || []).filter((c) => c.isActive).slice(0, 8);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 pb-14">
      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Left Storefront Sidebar */}
        <aside className="hidden lg:flex lg:w-60 shrink-0 flex-col gap-5">
          {/* Categories List Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#131221]">
            <p className="mb-3 text-sm font-extrabold">All Categories</p>
            <div className="space-y-1">
              {activeCategories.map((cat) => (
                <Link
                  key={cat.id}
                  to="/products"
                  search={{ categorySlug: cat.slug }}
                  className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-[#f3effe] hover:text-[#632ce5] dark:text-slate-300 dark:hover:bg-[#231d3d]"
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {getCategoryIcon(cat.slug || cat.name)}
                    <span className="truncate">{cat.name}</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-50" />
                </Link>
              ))}
              <Link
                to="/products"
                className="mt-1 flex items-center justify-between rounded-xl border-t border-slate-100 px-2.5 pt-2.5 text-xs font-bold text-[#632ce5] dark:border-slate-800"
              >
                <span>More Categories</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Seasonal Spotlight Card */}
          <Link
            to="/products"
            search={{ featured: 'true' }}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#3b1c8c] via-[#632ce5] to-[#7c3aed] p-5 text-white shadow-sm"
          >
            <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
              Featured Drop
            </span>
            <h3 className="mt-3 text-xl font-extrabold leading-tight">Curated Essentials</h3>
            <p className="mt-1 text-xs text-purple-100">Explore our newest top-rated gear.</p>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900">
              Shop Featured <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>

          {/* Best Deals Mint Card */}
          <Link
            to="/products"
            className="rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-50 p-5 text-slate-900 transition hover:shadow-md dark:from-emerald-950/60 dark:to-slate-900 dark:text-white border border-emerald-200/70 dark:border-emerald-900/40"
          >
            <p className="text-sm font-extrabold">Best Deals This Week</p>
            <p className="mt-1 text-xs opacity-75">Limited-time member markdowns</p>
            <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-bold text-white">
              Shop Deals <ArrowRight className="h-3 w-3" />
            </span>
          </Link>
        </aside>

        {/* Main Dynamic Sections Column */}
        <div className="min-w-0 flex-1 space-y-10">
          {sections.map((section, idx) => {
            switch (section.type) {
              case 'hero':
                return <DynamicHeroBentoSection key={section.id} section={section} />;
              case 'categories':
                return <DynamicCategoriesSection key={section.id} section={section} />;
              case 'product_display':
                return (
                  <DynamicProductDisplaySection
                    key={section.id}
                    section={section}
                    includeNewsletter={idx === firstProductDisplayIdx}
                    onAddToCart={handleAddToCart}
                    onToggleWishlist={toggleWishlist}
                    isWishlisted={isWishlisted}
                  />
                );
              case 'banner':
              case 'promotional':
                return <DynamicBannerOrPromoSection key={section.id} section={section} />;
              default:
                return null;
            }
          })}

          {firstProductDisplayIdx === -1 && (
            <div className="max-w-sm">
              <NewsletterCard />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
