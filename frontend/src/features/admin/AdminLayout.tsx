import React, { useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import {
  BarChart3,
  Boxes,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  Menu,
  Package,
  Paintbrush,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Store,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { isAdminUser, useAuthStore } from '@/stores/auth.store';
import { Button, ThemeSwitcher, ToastContainer } from '@/ui-kit';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/storefront', label: 'Storefront CMS', icon: Paintbrush },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/brands', label: 'Brands', icon: Store },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/coupons', label: 'Coupons', icon: Tag },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/shipping', label: 'Shipping', icon: Truck },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings & RBAC', icon: Settings },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
] as const;

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, clearSession } = useAuthStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (!isAdminUser(user)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold">Admin Access Required</h1>
          <p className="mt-2 text-sm text-slate-500">
            Please sign in with an administrator account to access the management console.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link to="/login">
              <Button>Sign in</Button>
            </Link>
            <Link to="/">
              <Button variant="outline">Storefront</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 dark:border-slate-800 dark:bg-slate-900 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <Link to="/admin" className="font-bold tracking-tight">
            AETHER <span className="text-sky-600 dark:text-sky-400">ADMIN</span>
          </Link>
          <button className="lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-4rem)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/admin' ? pathname === '/admin' : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Operations Console
            </span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <Link to="/">
              <Button variant="outline" size="sm">
                View Storefront
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={() => clearSession()}>
              Sign out
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-6">{children}</main>
      </div>
      <ToastContainer />
    </div>
  );
}
