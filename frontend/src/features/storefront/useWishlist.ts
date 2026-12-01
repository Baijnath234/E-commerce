import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '@/api/client';
import { useAuthStore } from '@/stores/auth.store';
import { useCartStore } from '@/stores/cart.store';
import { useToastStore } from '@/stores/toast.store';

interface WishlistResponse {
  id: string;
  items?: Array<{ id: string; productId: string }>;
}

export function useWebWishlist() {
  const user = useAuthStore((s) => s.user);
  const { wishlistProductIds, toggleGuestWishlist, setWishlistIds } = useCartStore();
  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();

  const { data } = useQuery<WishlistResponse>({
    queryKey: ['wishlist'],
    queryFn: () => axiosInstance.get('/wishlist').then((r) => r.data),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (data?.items) {
      setWishlistIds(data.items.map((item) => item.productId));
    }
  }, [data, setWishlistIds]);

  const toggleWishlist = async (productId: string) => {
    const saved = wishlistProductIds.includes(productId);
    toggleGuestWishlist(productId);

    if (!user) {
      pushToast({
        title: saved ? 'Removed from wishlist' : 'Saved to wishlist',
        variant: 'info',
      });
      return;
    }

    try {
      if (saved) {
        await axiosInstance.delete(`/wishlist/${productId}`);
      } else {
        await axiosInstance.post(`/wishlist/${productId}`);
      }
      await queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      pushToast({
        title: saved ? 'Removed from wishlist' : 'Saved to wishlist',
        variant: 'success',
      });
    } catch {
      toggleGuestWishlist(productId);
      pushToast({ title: 'Could not update wishlist', variant: 'error' });
    }
  };

  return {
    wishlistCount: wishlistProductIds.length,
    isWishlisted: (productId: string) => wishlistProductIds.includes(productId),
    toggleWishlist,
  };
}
