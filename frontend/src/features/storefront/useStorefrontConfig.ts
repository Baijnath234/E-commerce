import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient, axiosInstance } from '@/api/client';
import type { StorefrontConfigPayload } from '@/api/types';
import { isAdminUser, useAuthStore } from '@/stores/auth.store';
import { useThemeStore } from '@/stores/theme.store';

export function useStorefrontPreviewMode(): boolean {
  const user = useAuthStore((s) => s.user);
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('preview') === 'true' && isAdminUser(user);
}

export function useStorefrontConfig() {
  const isPreview = useStorefrontPreviewMode();
  const { resolved } = useThemeStore();

  const query = useQuery<StorefrontConfigPayload>({
    queryKey: ['storefront', isPreview ? 'preview' : 'published'],
    queryFn: () =>
      isPreview
        ? axiosInstance.get('/storefront/admin/preview').then((r) => r.data)
        : apiClient.storefront.published.$get(),
    staleTime: isPreview ? 0 : 60_000,
  });

  const config = query.data;

  useEffect(() => {
    if (!config || typeof document === 'undefined') return;
    const root = document.documentElement;
    const palette = resolved === 'dark' ? config.theme.darkPalette : config.theme.lightPalette;

    if (palette) {
      root.style.setProperty('--sf-primary', palette.primary);
      root.style.setProperty('--sf-accent', palette.accent);
      root.style.setProperty('--sf-bg', palette.background);
      root.style.setProperty('--sf-surface', palette.surface);
      root.style.setProperty('--sf-text', palette.textPrimary);
      root.style.setProperty('--sf-text-muted', palette.textSecondary);
    }

    if (config.theme.fontFamilyHeading) {
      root.style.setProperty('--sf-font-heading', config.theme.fontFamilyHeading);
    }
    if (config.theme.fontFamilyBody) {
      root.style.setProperty('--sf-font-body', config.theme.fontFamilyBody);
      document.body.style.fontFamily = config.theme.fontFamilyBody;
    }

    if (config.branding.siteName) {
      document.title = config.branding.tagline
        ? `${config.branding.siteName} — ${config.branding.tagline}`
        : config.branding.siteName;
    }

    if (config.branding.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = config.branding.faviconUrl;
    }
  }, [config, resolved]);

  return { ...query, isPreview };
}
