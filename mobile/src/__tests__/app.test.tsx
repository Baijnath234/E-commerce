import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mobileApi } from '../api/client';
import { OnboardingScreen } from '../screens/SplashAndOnboarding';
import { CartScreen, CheckoutScreen } from '../screens/CartCheckoutScreens';
import { OrdersScreen, ProfileScreen } from '../screens/AccountScreens';
import { useMobileAuthStore, useMobileCartStore } from '../stores';

jest.spyOn(mobileApi, 'get').mockImplementation(async (url: string) => {
  if (url === '/shipping/methods') {
    return {
      data: [
        {
          id: 'ship-1',
          name: 'Standard Delivery',
          carrier: 'UPS',
          rate: 0,
          estimatedDaysMin: 3,
          estimatedDaysMax: 5,
        },
      ],
    } as never;
  }
  return { data: {} } as never;
});

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: 0 },
    },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Mobile App Core Flows', () => {
  it('completes onboarding in auth store when Get Started is tapped', () => {
    useMobileAuthStore.setState({ hasSeenOnboarding: false });
    renderWithQuery(<OnboardingScreen />);
    fireEvent.press(screen.getByText('Get Started'));
    expect(useMobileAuthStore.getState().hasSeenOnboarding).toBe(true);
  });

  it('calls onSignIn and completes onboarding when Sign In is tapped on OnboardingScreen', () => {
    useMobileAuthStore.setState({ hasSeenOnboarding: false });
    const onSignIn = jest.fn();
    renderWithQuery(<OnboardingScreen onSignIn={onSignIn} />);
    fireEvent.press(screen.getByText('Sign In'));
    expect(useMobileAuthStore.getState().hasSeenOnboarding).toBe(true);
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('renders cart items, computes subtotal, applies coupon, and supports Clear All', () => {
    useMobileCartStore.getState().clear();
    useMobileCartStore.getState().addItem({
      variantId: 'v1',
      productName: 'Mechanical Keyboard',
      variantName: 'Charcoal',
      price: 189,
      quantity: 2,
    });

    renderWithQuery(<CartScreen navigation={{ navigate: jest.fn() }} />);

    expect(screen.getByText('Mechanical Keyboard')).toBeTruthy();
    expect(screen.getAllByText('$378.00').length).toBeGreaterThanOrEqual(1);

    fireEvent.changeText(screen.getByPlaceholderText('Enter coupon code'), 'welcome15');
    fireEvent.press(screen.getByText('Apply'));
    expect(useMobileCartStore.getState().couponCode).toBe('WELCOME15');

    fireEvent.press(screen.getByText('Clear All'));
    expect(useMobileCartStore.getState().items).toHaveLength(0);
  });

  it('renders 3-step checkout progress bar and shipping card', async () => {
    useMobileAuthStore.setState({ accessToken: null, user: null });
    useMobileCartStore.getState().clear();
    useMobileCartStore.getState().addItem({
      variantId: 'v1',
      productName: 'Studio Headphones',
      variantName: 'Obsidian',
      price: 249,
      quantity: 1,
    });

    renderWithQuery(<CheckoutScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);

    expect(screen.getByText('Checkout')).toBeTruthy();
    expect(screen.getByText('Shipping')).toBeTruthy();
    expect(screen.getByText('Payment')).toBeTruthy();
    expect(screen.getByText('Review')).toBeTruthy();
    expect(screen.getByText('Continue to Payment')).toBeTruthy();
    expect(await screen.findByText('Standard Delivery')).toBeTruthy();
  });

  it('renders ProfileScreen and OrdersScreen cleanly for guest users', () => {
    useMobileAuthStore.setState({ accessToken: null, user: null });

    const { unmount } = renderWithQuery(<ProfileScreen navigation={{ navigate: jest.fn() }} />);
    expect(screen.getByText('Guest Shopper')).toBeTruthy();
    expect(screen.getByText('My Orders')).toBeTruthy();
    expect(screen.getByText('My Wishlist')).toBeTruthy();
    unmount();

    renderWithQuery(<OrdersScreen navigation={{ navigate: jest.fn() }} />);
    expect(screen.getByText('My Orders')).toBeTruthy();
    expect(screen.getByText('Sign in to view orders')).toBeTruthy();
  });
});
