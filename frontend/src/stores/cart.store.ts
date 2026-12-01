import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface GuestCartItem {
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  variantName: string;
  sku: string;
  price: number;
  imageUrl?: string;
  quantity: number;
}

interface CartUIState {
  guestItems: GuestCartItem[];
  wishlistProductIds: string[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addGuestItem: (item: GuestCartItem) => void;
  updateGuestQty: (variantId: string, quantity: number) => void;
  removeGuestItem: (variantId: string) => void;
  clearGuestCart: () => void;
  toggleGuestWishlist: (productId: string) => void;
  setWishlistIds: (ids: string[]) => void;
}

export const useCartStore = create<CartUIState>()(
  persist(
    (set) => ({
      guestItems: [],
      wishlistProductIds: [],
      isDrawerOpen: false,
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      addGuestItem: (item) =>
        set((state) => {
          const existing = state.guestItems.find((i) => i.variantId === item.variantId);
          if (existing) {
            return {
              guestItems: state.guestItems.map((i) =>
                i.variantId === item.variantId ? { ...i, quantity: i.quantity + item.quantity } : i,
              ),
            };
          }
          return { guestItems: [...state.guestItems, item] };
        }),
      updateGuestQty: (variantId, quantity) =>
        set((state) => ({
          guestItems:
            quantity <= 0
              ? state.guestItems.filter((i) => i.variantId !== variantId)
              : state.guestItems.map((i) => (i.variantId === variantId ? { ...i, quantity } : i)),
        })),
      removeGuestItem: (variantId) =>
        set((state) => ({
          guestItems: state.guestItems.filter((i) => i.variantId !== variantId),
        })),
      clearGuestCart: () => set({ guestItems: [] }),
      toggleGuestWishlist: (productId) =>
        set((state) => ({
          wishlistProductIds: state.wishlistProductIds.includes(productId)
            ? state.wishlistProductIds.filter((id) => id !== productId)
            : [...state.wishlistProductIds, productId],
        })),
      setWishlistIds: (wishlistProductIds) => set({ wishlistProductIds }),
    }),
    { name: 'aether-cart' },
  ),
);
