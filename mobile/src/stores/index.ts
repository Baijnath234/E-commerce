import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface MobileUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: MobileUser | null;
  hasSeenOnboarding: boolean;
  setSession: (p: { accessToken: string; refreshToken: string; user: MobileUser }) => void;
  updateUser: (patch: Partial<MobileUser>) => void;
  clearSession: () => void;
  completeOnboarding: () => void;
}

export const useMobileAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      hasSeenOnboarding: false,
      setSession: ({ accessToken, refreshToken, user }) => set({ accessToken, refreshToken, user }),
      updateUser: (patch) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...patch } : null,
        })),
      clearSession: () => set({ accessToken: null, refreshToken: null, user: null }),
      completeOnboarding: () => set({ hasSeenOnboarding: true }),
    }),
    {
      name: 'aether-mobile-auth',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export interface MobileCartItem {
  variantId: string;
  productId?: string;
  productName: string;
  variantName: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
}

interface CartState {
  items: MobileCartItem[];
  couponCode: string | null;
  addItem: (item: MobileCartItem) => void;
  updateQty: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  setCouponCode: (code: string | null) => void;
  clear: () => void;
}

export const useMobileCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      couponCode: null,
      addItem: (item) =>
        set((state) => {
          const existing = state.items.find((i) => i.variantId === item.variantId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.variantId === item.variantId
                  ? {
                      ...i,
                      quantity: i.quantity + item.quantity,
                      imageUrl: item.imageUrl ?? i.imageUrl,
                    }
                  : i,
              ),
            };
          }
          return { items: [...state.items, item] };
        }),
      updateQty: (variantId, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.variantId !== variantId)
              : state.items.map((i) => (i.variantId === variantId ? { ...i, quantity } : i)),
        })),
      removeItem: (variantId) =>
        set((state) => ({ items: state.items.filter((i) => i.variantId !== variantId) })),
      setCouponCode: (couponCode) => set({ couponCode }),
      clear: () => set({ items: [], couponCode: null }),
    }),
    {
      name: 'aether-mobile-cart',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

interface WishlistState {
  productIds: string[];
  toggle: (productId: string) => void;
  setAll: (productIds: string[]) => void;
}

export const useMobileWishlistStore = create<WishlistState>()(
  persist(
    (set) => ({
      productIds: [],
      toggle: (productId) =>
        set((state) => ({
          productIds: state.productIds.includes(productId)
            ? state.productIds.filter((id) => id !== productId)
            : [...state.productIds, productId],
        })),
      setAll: (productIds) => set({ productIds }),
    }),
    {
      name: 'aether-mobile-wishlist',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

interface ThemeState {
  mode: 'light' | 'dark' | 'system';
  setMode: (mode: 'light' | 'dark' | 'system') => void;
}

export const useMobileThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: 'system',
      setMode: (mode) => set({ mode }),
    }),
    {
      name: 'aether-mobile-theme',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export function useThemeColors() {
  const mode = useMobileThemeStore((s) => s.mode);
  const systemScheme = useColorScheme();
  const sys = systemScheme === 'dark';
  const isDark = mode === 'dark' || (mode === 'system' && sys);

  return {
    isDark,
    bg: isDark ? '#0b0a14' : '#f7f7fb',
    surface: isDark ? '#151424' : '#ffffff',
    surfaceAlt: isDark ? '#1e1c31' : '#f1effa',
    surfaceMuted: isDark ? '#1c1b29' : '#f3f4f6',
    text: isDark ? '#f8fafc' : '#111827',
    muted: isDark ? '#9ca3af' : '#6b7280',
    border: isDark ? '#28263d' : '#e5e7eb',
    accent: isDark ? '#7c4dff' : '#632ce5',
    accentDark: isDark ? '#632ce5' : '#4a1dc0',
    accentSoft: isDark ? '#261e47' : '#efeafd',
    accentText: '#ffffff',
    danger: isDark ? '#f87171' : '#ef4444',
    success: isDark ? '#34d399' : '#10b981',
    warning: isDark ? '#fbbf24' : '#f59e0b',
    info: isDark ? '#60a5fa' : '#3b82f6',
  };
}
