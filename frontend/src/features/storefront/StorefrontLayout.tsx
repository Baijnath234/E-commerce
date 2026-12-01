import React, { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  Eye,
  Heart,
  LayoutDashboard,
  LayoutGrid,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { apiClient, axiosInstance } from '@/api/client';
import { isAdminUser, useAuthStore } from '@/stores/auth.store';
import { useCartStore } from '@/stores/cart.store';
import { useThemeStore } from '@/stores/theme.store';
import { Button, Skeleton, ThemeSwitcher, ToastContainer } from '@/ui-kit';
import { useStorefrontConfig } from './useStorefrontConfig';
import { useWebWishlist } from './useWishlist';

export function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [catsOpen, setCatsOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, clearSession } = useAuthStore();
  const { resolved } = useThemeStore();
  const { guestItems, isDrawerOpen, openDrawer, closeDrawer, updateGuestQty, removeGuestItem } =
    useCartStore();
  const { wishlistCount } = useWebWishlist();

  const { data: sfConfig, isLoading: loadingConfig, isPreview } = useStorefrontConfig();

  const { data: categoriesData } = useQuery({
    queryKey: ['categories', 'header'],
    queryFn: () => apiClient.categories.$get({ query: { limit: 20 } }),
  });

  const { data: serverCart } = useQuery({
    queryKey: ['cart'],
    queryFn: () => apiClient.cart.$get(),
    enabled: Boolean(user),
  });

  const { data: notifications } = useQuery<{
    items?: Array<{
      id: string;
      title: string;
      message: string;
      isRead: boolean;
      createdAt: string;
    }>;
  }>({
    queryKey: ['notifications'],
    queryFn: () =>
      axiosInstance.get('/notifications', { params: { limit: 10 } }).then((r) => r.data),
    enabled: Boolean(user),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => axiosInstance.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => axiosInstance.patch('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const cartCount = user
    ? (serverCart?.items || []).reduce((acc, i) => acc + i.quantity, 0)
    : guestItems.reduce((acc, i) => acc + i.quantity, 0);

  const notificationItems = notifications?.items || [];
  const unreadNotifications = notificationItems.filter((n) => !n.isRead).length;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({ to: '/products', search: { q: searchTerm || undefined } });
  };

  const branding = sfConfig?.branding;
  const header = sfConfig?.header;
  const footer = sfConfig?.footer;
  const theme = sfConfig?.theme;
  const activeLogo =
    resolved === 'dark' ? branding?.darkLogoUrl || branding?.logoUrl : branding?.logoUrl;

  const visibleNavLinks = [...(header?.navigationLinks || [])]
    .filter((n) => n.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const navItems =
    visibleNavLinks.length > 0
      ? visibleNavLinks
      : [
          { id: 'def-home', label: 'Home', url: '/', openInNewTab: false },
          { id: 'def-shop', label: 'Shop', url: '/products', openInNewTab: false },
          {
            id: 'def-deals',
            label: 'Deals',
            url: '/products?featured=true',
            openInNewTab: false,
          },
          { id: 'def-contact', label: 'Contact', url: '/contact', openInNewTab: false },
        ];

  const categories = (categoriesData?.items || []).filter((c) => c.isActive);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: 'var(--sf-bg, var(--bg-page))',
        color: 'var(--sf-text, var(--text-primary))',
        fontFamily: 'var(--sf-font-body, inherit)',
      }}
    >
      {/* Preview Mode Banner */}
      {isPreview && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-semibold flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <Eye className="h-4 w-4" />
            Storefront Draft Preview Mode — Changes shown here are not yet published live.
          </span>
          <Link to="/admin/storefront" className="underline font-bold">
            Return to Storefront CMS
          </Link>
        </div>
      )}

      {/* Top Deep Violet Utility Announcement Bar */}
      {(header?.announcementEnabled ?? true) && (
        <div
          className="text-xs py-2 px-4 font-medium bg-gradient-to-r from-[#2e1065] via-[#4c1d95] to-[#3b0764] text-white"
          style={
            header?.announcementBgColor && header.announcementBgColor !== '#0f172a'
              ? {
                  backgroundImage: 'none',
                  backgroundColor: header.announcementBgColor,
                  color: header.announcementTextColor || '#ffffff',
                }
              : undefined
          }
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <p className="truncate">
              {header?.announcementText || 'Free Shipping on orders over $100'}
            </p>
            <div className="hidden sm:flex items-center gap-4 text-[11px] text-purple-200">
              <Link to="/account" className="hover:text-white transition-colors">
                Track Order
              </Link>
              <span className="opacity-40">|</span>
              <Link to="/contact" className="hover:text-white transition-colors">
                Help
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Header */}
      <header
        className="sticky top-0 z-40 border-b border-slate-200/80 backdrop-blur-md dark:border-slate-800"
        style={{ backgroundColor: 'var(--sf-surface, var(--bg-surface))' }}
      >
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand + All Categories + Nav */}
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/"
              className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight"
              style={{ fontFamily: 'var(--sf-font-heading, inherit)' }}
            >
              {activeLogo ? (
                <img
                  src={activeLogo}
                  alt={branding?.siteName || 'Store'}
                  className="h-9 w-auto object-contain"
                />
              ) : loadingConfig ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b5cf6] to-[#632ce5] text-white shadow-xs">
                    <ShoppingBag className="h-5 w-5" />
                  </span>
                  <span>{branding?.siteName || 'Aether'}</span>
                </>
              )}
            </Link>

            {/* All Categories Pill Dropdown */}
            <div className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => setCatsOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#632ce5] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#5120c7] cursor-pointer"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>All Categories</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-85" />
              </button>

              {catsOpen && (
                <div
                  onMouseLeave={() => setCatsOpen(false)}
                  className="absolute left-0 top-12 z-50 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-[#131221]"
                >
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to="/products"
                      search={{ categorySlug: cat.slug }}
                      onClick={() => setCatsOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-[#f3effe] hover:text-[#632ce5] dark:text-slate-200 dark:hover:bg-[#221c3d]"
                    >
                      <span>{cat.name}</span>
                      <span className="text-xs opacity-50">&rsaquo;</span>
                    </Link>
                  ))}
                  <Link
                    to="/products"
                    onClick={() => setCatsOpen(false)}
                    className="mt-1 flex items-center justify-center rounded-xl border-t border-slate-100 px-3 py-2 text-xs font-bold text-[#632ce5] dark:border-slate-800"
                  >
                    Browse All Products
                  </Link>
                </div>
              )}
            </div>

            <nav className="hidden xl:flex items-center gap-5 text-sm font-semibold">
              {navItems.map((nav) =>
                nav.url.startsWith('http') || nav.openInNewTab ? (
                  <a
                    key={nav.id}
                    href={nav.url}
                    target={nav.openInNewTab ? '_blank' : undefined}
                    rel="noreferrer"
                    className="opacity-80 hover:opacity-100 hover:text-[#632ce5] transition-colors"
                  >
                    {nav.label}
                  </a>
                ) : (
                  <Link
                    key={nav.id}
                    to={nav.url as never}
                    className="opacity-85 hover:opacity-100 hover:text-[#632ce5] transition-colors"
                  >
                    {nav.label}
                  </Link>
                ),
              )}
            </nav>
          </div>

          {/* Search Pill Bar */}
          {(header?.showSearch ?? true) && (
            <form
              onSubmit={handleSearch}
              className="hidden md:flex flex-1 max-w-md items-center rounded-full border border-slate-200 bg-slate-50/80 pl-4 pr-1 py-1 focus-within:border-[#632ce5] focus-within:bg-white dark:border-slate-700 dark:bg-[#1a182b] dark:focus-within:bg-[#131221]"
            >
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search for products..."
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search products"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#632ce5] text-white transition hover:bg-[#5120c7] cursor-pointer"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* Right Icon Actions */}
          <div className="flex items-center gap-2">
            {(theme?.allowThemeToggle ?? true) && <ThemeSwitcher />}

            {isAdminUser(user) && (
              <Link to="/admin">
                <Button variant="outline" size="sm">
                  <LayoutDashboard className="h-4 w-4" />
                  <span className="hidden lg:inline">Admin</span>
                </Button>
              </Link>
            )}

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setCatsOpen(false);
                  setNotificationsOpen((prev) => !prev);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadNotifications > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  onMouseLeave={() => setNotificationsOpen(false)}
                  className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#131221]"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                    <span className="text-sm font-bold">Notifications</span>
                    <div className="flex items-center gap-2">
                      {user && unreadNotifications > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllReadMutation.mutate()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#632ce5] hover:underline dark:text-[#a78bfa] cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Close notifications"
                        onClick={() => setNotificationsOpen(false)}
                        className="rounded p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {!user ? (
                    <div className="p-5 text-center space-y-3">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sign in to view your order and shipment notifications.
                      </p>
                      <Link
                        to="/login"
                        onClick={() => setNotificationsOpen(false)}
                        className="inline-flex h-8 items-center justify-center rounded-full bg-[#632ce5] px-4 text-xs font-bold text-white hover:bg-[#5120c7]"
                      >
                        Sign in
                      </Link>
                    </div>
                  ) : notificationItems.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                      No notifications yet.
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notificationItems.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.isRead) markReadMutation.mutate(n.id);
                          }}
                          className={`w-full px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-[#1c1a30] cursor-pointer ${
                            n.isRead ? 'opacity-75' : 'bg-[#f8f5ff] dark:bg-[#1e1836]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold">{n.title}</p>
                            {!n.isRead && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#632ce5]" />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {n.message}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}

                  {user && (
                    <div className="border-t border-slate-100 px-4 py-2.5 text-center dark:border-slate-800">
                      <Link
                        to="/account"
                        search={{ tab: 'notifications' } as never}
                        onClick={() => setNotificationsOpen(false)}
                        className="text-xs font-bold text-[#632ce5] hover:underline dark:text-[#a78bfa]"
                      >
                        View all in Account
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>

            {(header?.showAccount ?? true) &&
              (user ? (
                <div className="flex items-center gap-1.5">
                  <Link to="/account">
                    <Button variant="ghost" size="sm">
                      <User className="h-4 w-4" />
                      <span className="hidden sm:inline">{user.firstName}</span>
                    </Button>
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => clearSession()}>
                    Sign out
                  </Button>
                </div>
              ) : (
                <Link
                  to="/login"
                  aria-label="Sign in"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-xs font-semibold hover:border-[#632ce5] hover:text-[#632ce5] dark:border-slate-700 transition-colors"
                >
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign in</span>
                </Link>
              ))}

            <Link
              to="/account"
              aria-label="Wishlist"
              className="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Heart className="h-4.5 w-4.5" />
              {wishlistCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open cart"
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#632ce5] text-white shadow-xs transition hover:bg-[#5120c7] cursor-pointer"
            >
              <ShoppingCart className="h-4.5 w-4.5" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Rich Storefront Footer */}
      <footer
        className="mt-16 border-t border-slate-200/80 dark:border-slate-800"
        style={{ backgroundColor: 'var(--sf-surface, var(--bg-surface))' }}
      >
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-5 sm:px-6 text-sm">
          <div>
            <div className="flex items-center gap-2 font-extrabold text-lg">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b5cf6] to-[#632ce5] text-white">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <span style={{ fontFamily: 'var(--sf-font-heading, inherit)' }}>
                {branding?.siteName || 'Aether'}
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed opacity-75">
              {footer?.aboutText ||
                'Your one-stop shop for precision electronics, gear, and everyday essentials.'}
            </p>
          </div>

          {(footer?.columns || []).map((col) => (
            <div key={col.id}>
              <p className="font-bold text-slate-900 dark:text-white">{col.title}</p>
              <ul className="mt-3 space-y-2 text-xs opacity-75">
                {col.links.map((lnk, idx) => (
                  <li key={`${col.id}-${idx}`}>
                    <Link
                      to={lnk.url as never}
                      className="hover:text-[#632ce5] hover:opacity-100 transition-colors"
                    >
                      {lnk.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {(!footer?.columns || footer.columns.length === 0) && (
            <>
              <div>
                <p className="font-bold">Quick Links</p>
                <ul className="mt-3 space-y-2 text-xs opacity-75">
                  <li>
                    <Link to="/" className="hover:text-[#632ce5]">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link to="/products" className="hover:text-[#632ce5]">
                      Shop All
                    </Link>
                  </li>
                  <li>
                    <Link to="/cart" className="hover:text-[#632ce5]">
                      Cart
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-bold">Customer Service</p>
                <ul className="mt-3 space-y-2 text-xs opacity-75">
                  <li>
                    <Link to="/account" className="hover:text-[#632ce5]">
                      Track Order
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="hover:text-[#632ce5]">
                      Contact Us
                    </Link>
                  </li>
                  <li>
                    <Link to="/privacy" className="hover:text-[#632ce5]">
                      Privacy Policy
                    </Link>
                  </li>
                </ul>
              </div>
            </>
          )}

          {sfConfig?.pages && sfConfig.pages.length > 0 && (
            <div>
              <p className="font-bold">Information</p>
              <ul className="mt-3 space-y-2 text-xs opacity-75">
                {sfConfig.pages.map((p) => (
                  <li key={p.id}>
                    <Link
                      to="/pages/$slug"
                      params={{ slug: p.slug }}
                      className="hover:text-[#632ce5]"
                    >
                      {p.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="lg:justify-self-end">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#1a182d]">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#632ce5] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold">Secure &amp; Trusted</p>
                <p className="text-[11px] opacity-70">Your data is safe with us</p>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200/80 dark:border-slate-800">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 text-xs opacity-75">
            <span>
              {footer?.copyrightText ||
                `© ${new Date().getFullYear()} ${branding?.siteName || 'Aether'}. All rights reserved.`}
            </span>
            <div className="flex items-center gap-2 font-bold text-[11px]">
              <span className="rounded border border-slate-300 px-2 py-0.5 dark:border-slate-700">
                VISA
              </span>
              <span className="rounded border border-slate-300 px-2 py-0.5 dark:border-slate-700">
                Mastercard
              </span>
              <span className="rounded border border-slate-300 px-2 py-0.5 dark:border-slate-700">
                Stripe
              </span>
              <span className="rounded border border-slate-300 px-2 py-0.5 dark:border-slate-700">
                PayPal
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Slide-over Cart Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white p-6 shadow-2xl dark:bg-[#131221]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-lg font-bold">Shopping Cart ({cartCount})</h2>
              <button
                onClick={closeDrawer}
                aria-label="Close cart drawer"
                className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {user ? (
                (serverCart?.items || []).length === 0 ? (
                  <p className="text-sm text-slate-500">Your cart is empty.</p>
                ) : (
                  serverCart!.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800"
                    >
                      <div>
                        <p className="text-sm font-semibold">{item.variant.product?.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.variant.name} &times; {item.quantity}
                        </p>
                      </div>
                      <span className="text-sm font-bold">
                        ${(Number(item.variant.price) * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))
                )
              ) : guestItems.length === 0 ? (
                <p className="text-sm text-slate-500">Your cart is empty.</p>
              ) : (
                guestItems.map((item) => (
                  <div
                    key={item.variantId}
                    className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800"
                  >
                    <div>
                      <p className="text-sm font-semibold">{item.productName}</p>
                      <p className="text-xs text-slate-500">{item.variantName}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <button
                          className="rounded-md border border-slate-200 px-2 text-xs dark:border-slate-700"
                          onClick={() => updateGuestQty(item.variantId, item.quantity - 1)}
                        >
                          -
                        </button>
                        <span className="text-xs font-semibold">{item.quantity}</span>
                        <button
                          className="rounded-md border border-slate-200 px-2 text-xs dark:border-slate-700"
                          onClick={() => updateGuestQty(item.variantId, item.quantity + 1)}
                        >
                          +
                        </button>
                        <button
                          className="ml-2 text-xs font-medium text-rose-500"
                          onClick={() => removeGuestItem(item.variantId)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <span className="text-sm font-bold">
                      ${(item.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-slate-200 pt-4 space-y-2.5 dark:border-slate-800">
              <Link to="/cart" onClick={closeDrawer} className="block">
                <Button variant="outline" className="w-full rounded-xl">
                  View Full Cart
                </Button>
              </Link>
              <Link to="/checkout" onClick={closeDrawer} className="block">
                <button
                  type="button"
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#632ce5] text-sm font-bold text-white transition hover:bg-[#5120c7] cursor-pointer"
                >
                  Proceed to Checkout
                </button>
              </Link>
            </div>
          </div>
        </div>
      )}

      <ToastContainer />
    </div>
  );
}
