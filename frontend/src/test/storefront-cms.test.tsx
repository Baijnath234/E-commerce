import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HomePage } from '@/features/storefront/HomePage';
import { StorefrontLayout } from '@/features/storefront/StorefrontLayout';
import { AdminStorefrontPage } from '@/features/admin/AdminStorefrontPage';
import { useAuthStore } from '@/stores/auth.store';
import { apiClient, axiosInstance } from '@/api/client';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  useParams: () => ({}),
  useSearch: () => ({}),
  useNavigate: () => vi.fn(),
  useRouterState: () => '/admin/storefront',
}));

const sampleConfig = {
  id: 'cfg-1',
  status: 'published' as const,
  version: 3,
  publishedVersion: 3,
  branding: {
    siteName: 'NOVA GOODS',
    tagline: 'Admin Controlled Storefront',
    logoUrl: null,
    darkLogoUrl: null,
    faviconUrl: null,
  },
  theme: {
    defaultMode: 'light' as const,
    allowThemeToggle: true,
    fontFamilyHeading: 'Inter, system-ui, sans-serif',
    fontFamilyBody: 'Inter, system-ui, sans-serif',
    lightPalette: {
      primary: '#0f172a',
      accent: '#0284c7',
      background: '#f8fafc',
      surface: '#ffffff',
      textPrimary: '#0f172a',
      textSecondary: '#475569',
    },
    darkPalette: {
      primary: '#38bdf8',
      accent: '#0ea5e9',
      background: '#090d16',
      surface: '#111827',
      textPrimary: '#f8fafc',
      textSecondary: '#94a3b8',
    },
  },
  header: {
    announcementEnabled: true,
    announcementText: 'Dynamic Banner Text',
    announcementBgColor: '#0f172a',
    announcementTextColor: '#ffffff',
    showSearch: true,
    showAccount: true,
    navigationLinks: [],
  },
  footer: {
    aboutText: 'Dynamic footer copy',
    copyrightText: '© Nova Goods',
    newsletterEnabled: false,
    newsletterTitle: '',
    columns: [],
    socialLinks: [],
  },
  sections: [
    {
      id: 'sec-hero',
      type: 'hero' as const,
      title: 'CMS Driven Hero Headline',
      subtitle: 'Rendered directly from PostgreSQL config',
      isVisible: true,
      sortOrder: 0,
      settings: { primaryCtaLabel: 'Shop Now', primaryCtaUrl: '/products' },
    },
    {
      id: 'sec-hidden',
      type: 'banner' as const,
      title: 'Hidden Promo Should Not Render',
      subtitle: 'Hidden',
      isVisible: false,
      sortOrder: 1,
      settings: {},
    },
    {
      id: 'sec-promo',
      type: 'promotional' as const,
      title: 'Autumn Hardware Sale',
      subtitle: 'Save with code AUTUMN10',
      isVisible: true,
      sortOrder: 2,
      settings: { couponCode: 'AUTUMN10', badge: 'Promo' },
    },
  ],
};

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Storefront CMS Dynamic Rendering & Admin Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders storefront homepage sections dynamically from CMS config and hides disabled sections', async () => {
    vi.spyOn(apiClient.storefront.published, '$get').mockResolvedValue(sampleConfig);
    vi.spyOn(apiClient.categories, '$get').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 1 },
    });
    vi.spyOn(apiClient.products, '$get').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 4, total: 0, totalPages: 1 },
    });

    renderWithQuery(<HomePage />);

    await waitFor(() => {
      expect(screen.getByText('CMS Driven Hero Headline')).toBeInTheDocument();
      expect(screen.getByText('Autumn Hardware Sale')).toBeInTheDocument();
      expect(screen.getByText('Free Shipping')).toBeInTheDocument();
      expect(screen.getByText('Subscribe to Our Newsletter')).toBeInTheDocument();
    });
    expect(screen.queryByText('Hidden Promo Should Not Render')).not.toBeInTheDocument();
  });

  it('allows admin to view sections, switch to branding tab, and save draft', async () => {
    const user = userEvent.setup();
    vi.spyOn(axiosInstance, 'get').mockImplementation(async (url: string) => {
      if (url === '/storefront/admin/draft') return { data: sampleConfig };
      if (url === '/storefront/admin/pages') return { data: [] };
      return { data: { items: [] } };
    });
    vi.spyOn(apiClient.categories, '$get').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });
    const putSpy = vi.spyOn(axiosInstance, 'put').mockResolvedValue({ data: sampleConfig });

    renderWithQuery(<AdminStorefrontPage />);

    await waitFor(() => {
      expect(screen.getByText('Storefront Management')).toBeInTheDocument();
      expect(screen.getByText('CMS Driven Hero Headline')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Branding, Colors & Typography' }));
    expect(screen.getByDisplayValue('NOVA GOODS')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/storefront/admin/draft',
        expect.objectContaining({ branding: expect.objectContaining({ siteName: 'NOVA GOODS' }) }),
      );
    });
  });

  it('opens notifications popover from header bell button and marks all read', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({
      user: {
        id: 'u-1',
        email: 'alex@aethercommerce.io',
        firstName: 'Alex',
        lastName: 'Mercer',
        emailVerified: true,
        status: 'active',
        roles: ['customer'],
        permissions: [],
      },
      accessToken: 'tok',
      refreshToken: 'ref',
    });

    vi.spyOn(apiClient.storefront.published, '$get').mockResolvedValue(sampleConfig);
    vi.spyOn(apiClient.categories, '$get').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });
    vi.spyOn(apiClient.cart, '$get').mockResolvedValue({
      id: 'c-1',
      couponCode: null,
      items: [],
      subtotal: 0,
      discountTotal: 0,
      estimatedTax: 0,
      estimatedShipping: 0,
      grandTotal: 0,
    });
    vi.spyOn(axiosInstance, 'get').mockImplementation(async (url: string) => {
      if (url === '/notifications') {
        return {
          data: {
            items: [
              {
                id: 'n-1',
                title: 'Order #ORD-100 placed',
                message: 'Thank you for your order!',
                isRead: false,
                createdAt: new Date().toISOString(),
              },
            ],
          },
        };
      }
      return { data: { items: [] } };
    });
    const patchSpy = vi
      .spyOn(axiosInstance, 'patch')
      .mockResolvedValue({ data: { readAll: true } });

    renderWithQuery(
      <StorefrontLayout>
        <div>Body</div>
      </StorefrontLayout>,
    );

    const bellBtn = await screen.findByRole('button', { name: 'Notifications' });
    await user.click(bellBtn);

    expect(await screen.findByText('Order #ORD-100 placed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mark all read/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/notifications/read-all');
    });
  });
});
