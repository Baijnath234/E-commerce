import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { mobileApi } from '../api/client';
import { useMobileAuthStore, useMobileWishlistStore } from '../stores';

interface WishlistApiResponse {
  id: string;
  items?: Array<{
    id: string;
    productId: string;
    product?: {
      id: string;
      name: string;
      slug: string;
      basePrice: string | number;
      ratingAvg?: string | number | null;
      ratingCount?: number | null;
      images?: Array<{ url: string }>;
      variants?: Array<{ id: string; name: string; price: string | number; sku: string }>;
    };
  }>;
}

export function useWishlistSync() {
  const accessToken = useMobileAuthStore((s) => s.accessToken);
  const { productIds, setAll, toggle } = useMobileWishlistStore();
  const queryClient = useQueryClient();

  const { data } = useQuery<WishlistApiResponse>({
    queryKey: ['mobile', 'wishlist'],
    queryFn: () => mobileApi.get('/wishlist').then((r) => r.data),
    enabled: Boolean(accessToken),
  });

  useEffect(() => {
    if (data?.items) {
      setAll(data.items.map((item) => item.productId));
    }
  }, [data, setAll]);

  const toggleWishlist = async (productId: string) => {
    const currentlySaved = productIds.includes(productId);
    toggle(productId);
    if (!accessToken) {
      return;
    }
    try {
      if (currentlySaved) {
        await mobileApi.delete(`/wishlist/${productId}`);
      } else {
        await mobileApi.post(`/wishlist/${productId}`);
      }
      await queryClient.invalidateQueries({ queryKey: ['mobile', 'wishlist'] });
    } catch {
      toggle(productId);
    }
  };

  return {
    productIds,
    isWishlisted: (id: string) => productIds.includes(id),
    toggleWishlist,
    wishlistItems: data?.items ?? [],
  };
}
