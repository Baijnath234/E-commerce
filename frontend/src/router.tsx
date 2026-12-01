import React from 'react';
import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router';
import { StorefrontLayout } from './features/storefront/StorefrontLayout';
import { HomePage } from './features/storefront/HomePage';
import { ProductCatalogPage } from './features/storefront/ProductCatalogPage';
import { ProductDetailPage } from './features/storefront/ProductDetailPage';
import { CartPage, CheckoutPage } from './features/storefront/CartAndCheckoutPages';
import {
  AccountPage,
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
} from './features/storefront/AuthAndAccountPages';
import {
  ContactPage,
  DynamicContentPage,
  PrivacyPage,
  TermsPage,
} from './features/storefront/InfoPages';
import { AdminLayout } from './features/admin/AdminLayout';
import { AdminDashboardPage } from './features/admin/AdminDashboardPage';
import { AdminStorefrontPage } from './features/admin/AdminStorefrontPage';
import { AdminProductsPage } from './features/admin/AdminProductsPage';
import { AdminCustomersPage, AdminOrdersPage } from './features/admin/AdminOrdersAndCustomers';
import {
  AdminAuditLogsPage,
  AdminBrandsPage,
  AdminCategoriesPage,
  AdminCouponsPage,
  AdminInventoryPage,
  AdminPaymentsPage,
  AdminReportsPage,
  AdminSettingsPage,
  AdminShippingPage,
} from './features/admin/AdminOpsPages';

const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

const storefrontLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'storefront',
  component: () => (
    <StorefrontLayout>
      <Outlet />
    </StorefrontLayout>
  ),
});

const homeRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/',
  component: HomePage,
});

const productsRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/products',
  component: ProductCatalogPage,
});

const productDetailRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/products/$slug',
  component: ProductDetailPage,
});

const cartRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/cart',
  component: CartPage,
});

const checkoutRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/checkout',
  component: CheckoutPage,
});

const loginRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/login',
  component: LoginPage,
});

const registerRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/register',
  component: RegisterPage,
});

const forgotPasswordRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/forgot-password',
  component: ForgotPasswordPage,
});

const accountRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/account',
  component: AccountPage,
});

const contactRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/contact',
  component: ContactPage,
});

const privacyRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/privacy',
  component: PrivacyPage,
});

const termsRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/terms',
  component: TermsPage,
});

const dynamicPageRoute = createRoute({
  getParentRoute: () => storefrontLayoutRoute,
  path: '/pages/$slug',
  component: () => <DynamicContentPage />,
});

const adminLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'admin',
  component: () => (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  ),
});

const adminDashboardRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin',
  component: AdminDashboardPage,
});

const adminStorefrontRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/storefront',
  component: AdminStorefrontPage,
});

const adminProductsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/products',
  component: AdminProductsPage,
});

const adminCategoriesRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/categories',
  component: AdminCategoriesPage,
});

const adminBrandsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/brands',
  component: AdminBrandsPage,
});

const adminOrdersRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/orders',
  component: AdminOrdersPage,
});

const adminCustomersRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/customers',
  component: AdminCustomersPage,
});

const adminInventoryRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/inventory',
  component: AdminInventoryPage,
});

const adminCouponsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/coupons',
  component: AdminCouponsPage,
});

const adminPaymentsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/payments',
  component: AdminPaymentsPage,
});

const adminShippingRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/shipping',
  component: AdminShippingPage,
});

const adminReportsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/reports',
  component: AdminReportsPage,
});

const adminSettingsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/settings',
  component: AdminSettingsPage,
});

const adminAuditLogsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/admin/audit-logs',
  component: AdminAuditLogsPage,
});

const routeTree = rootRoute.addChildren([
  storefrontLayoutRoute.addChildren([
    homeRoute,
    productsRoute,
    productDetailRoute,
    cartRoute,
    checkoutRoute,
    loginRoute,
    registerRoute,
    forgotPasswordRoute,
    accountRoute,
    contactRoute,
    privacyRoute,
    termsRoute,
    dynamicPageRoute,
  ]),
  adminLayoutRoute.addChildren([
    adminDashboardRoute,
    adminStorefrontRoute,
    adminProductsRoute,
    adminCategoriesRoute,
    adminBrandsRoute,
    adminOrdersRoute,
    adminCustomersRoute,
    adminInventoryRoute,
    adminCouponsRoute,
    adminPaymentsRoute,
    adminShippingRoute,
    adminReportsRoute,
    adminSettingsRoute,
    adminAuditLogsRoute,
  ]),
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
