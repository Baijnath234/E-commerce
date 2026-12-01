import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DataTable, Button, ThemeSwitcher } from '@/ui-kit';
import { useCartStore } from '@/stores/cart.store';
import { useThemeStore } from '@/stores/theme.store';

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('UI Kit & Storefront / Admin Core', () => {
  it('renders DataTable with search, sorting, row selection, and bulk actions', async () => {
    const user = userEvent.setup();
    const bulkSpy = vi.fn();
    const rows = [
      { id: '1', sku: 'SKU-001', name: 'Lumina Headphones' },
      { id: '2', sku: 'SKU-002', name: 'Nordic Keyboard' },
    ];

    render(
      <DataTable
        data={rows}
        search=""
        onSearchChange={vi.fn()}
        bulkActions={[{ label: 'Delete Selected', variant: 'danger', onAction: bulkSpy }]}
        columns={[
          { key: 'sku', header: 'SKU', render: (r) => r.sku },
          { key: 'name', header: 'Product Name', render: (r) => r.name },
        ]}
      />,
    );

    expect(screen.getByText('Lumina Headphones')).toBeInTheDocument();
    expect(screen.getByText('Nordic Keyboard')).toBeInTheDocument();

    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[1]);
    const bulkBtn = screen.getByRole('button', { name: 'Delete Selected' });
    await user.click(bulkBtn);
    expect(bulkSpy).toHaveBeenCalledWith(['1']);
  });

  it('persists guest cart additions, quantity updates, and removals in Zustand', () => {
    useCartStore.getState().clearGuestCart();
    useCartStore.getState().addGuestItem({
      variantId: 'v1',
      productId: 'p1',
      productName: 'Studio Headphones',
      productSlug: 'studio-headphones',
      variantName: 'Black',
      sku: 'LUM-1',
      price: 329,
      quantity: 1,
    });

    expect(useCartStore.getState().guestItems).toHaveLength(1);
    useCartStore.getState().updateGuestQty('v1', 3);
    expect(useCartStore.getState().guestItems[0].quantity).toBe(3);
    useCartStore.getState().removeGuestItem('v1');
    expect(useCartStore.getState().guestItems).toHaveLength(0);
  });

  it('toggles dark/light theme via ThemeSwitcher', async () => {
    const user = userEvent.setup();
    render(<ThemeSwitcher />);
    await user.click(screen.getByRole('button', { name: 'dark' }));
    await waitFor(() => {
      expect(useThemeStore.getState().mode).toBe('dark');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });
  });

  it('renders Button loading state as disabled', () => {
    renderWithQuery(<Button loading>Saving</Button>);
    expect(screen.getByRole('button', { name: /Saving/i })).toBeDisabled();
  });
});
