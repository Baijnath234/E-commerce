import {
  StorefrontBrandingConfig,
  StorefrontFooterConfig,
  StorefrontHeaderConfig,
  StorefrontSectionType,
  StorefrontThemeConfig,
} from '@/database/entities';

export const DEFAULT_BRANDING: StorefrontBrandingConfig = {
  siteName: 'AETHER',
  tagline: 'Modern Physical Goods',
  logoUrl: null,
  darkLogoUrl: null,
  faviconUrl: null,
};

export const DEFAULT_THEME: StorefrontThemeConfig = {
  defaultMode: 'system',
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
};

export const DEFAULT_HEADER: StorefrontHeaderConfig = {
  announcementEnabled: true,
  announcementText:
    'Complimentary ground shipping on orders over $100 — Use code WELCOME15 for 15% off',
  announcementBgColor: '#0f172a',
  announcementTextColor: '#ffffff',
  showSearch: true,
  showAccount: true,
  navigationLinks: [
    {
      id: 'nav-1',
      label: 'Shop All',
      url: '/products',
      openInNewTab: false,
      isVisible: true,
      sortOrder: 0,
    },
    {
      id: 'nav-2',
      label: 'Featured',
      url: '/products?featured=true',
      openInNewTab: false,
      isVisible: true,
      sortOrder: 1,
    },
    {
      id: 'nav-3',
      label: 'Trending',
      url: '/products?trending=true',
      openInNewTab: false,
      isVisible: true,
      sortOrder: 2,
    },
    {
      id: 'nav-4',
      label: 'Support',
      url: '/contact',
      openInNewTab: false,
      isVisible: true,
      sortOrder: 3,
    },
  ],
};

export const DEFAULT_FOOTER: StorefrontFooterConfig = {
  aboutText: 'Precision-crafted physical goods engineered for daily focus and longevity.',
  copyrightText: '© Aether Commerce. All rights reserved.',
  newsletterEnabled: false,
  newsletterTitle: 'Join our dispatch list for new drops.',
  columns: [
    {
      id: 'col-1',
      title: 'Catalog',
      links: [
        { label: 'All Products', url: '/products' },
        { label: 'Featured', url: '/products?featured=true' },
        { label: 'Trending', url: '/products?trending=true' },
      ],
    },
    {
      id: 'col-2',
      title: 'Account',
      links: [
        { label: 'Orders & Tracking', url: '/account' },
        { label: 'Shopping Cart', url: '/cart' },
        { label: 'Customer Support', url: '/contact' },
      ],
    },
  ],
  socialLinks: [],
};

export const DEFAULT_SECTIONS = [
  {
    type: StorefrontSectionType.HERO,
    title: 'Engineered Physical Goods for Modern Work & Life.',
    subtitle:
      'Acoustic studio hardware, CNC mechanical keyboards, and technical outerwear — crafted for durability and backed by real-time stock fulfillment.',
    isVisible: true,
    sortOrder: 0,
    settings: {
      badgeText: 'New Season Collection',
      primaryCtaLabel: 'Explore Catalog',
      primaryCtaUrl: '/products',
      secondaryCtaLabel: 'Featured Drops',
      secondaryCtaUrl: '/products?featured=true',
      imageUrl:
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80',
      overlayOpacity: 0.72,
      highlights: [
        {
          title: 'Express Dispatch',
          description: 'Same-day warehouse reservation & tracked carriers.',
        },
        {
          title: 'Verified Payments',
          description: 'Idempotent checkout with server-verified encryption.',
        },
      ],
    },
  },
  {
    type: StorefrontSectionType.CATEGORIES,
    title: 'Shop by Category',
    subtitle: 'Browse curated hardware and apparel departments',
    isVisible: true,
    sortOrder: 1,
    settings: {
      viewAllLabel: 'Browse all',
      viewAllUrl: '/products',
      maxItems: 6,
      selectedCategoryIds: [],
    },
  },
  {
    type: StorefrontSectionType.PRODUCT_DISPLAY,
    title: 'Featured Products',
    subtitle: null,
    isVisible: true,
    sortOrder: 2,
    settings: {
      source: 'featured',
      maxItems: 4,
      columns: 4,
      showPrice: true,
      showRating: true,
      viewMoreLabel: 'View more',
      viewMoreUrl: '/products?featured=true',
    },
  },
  {
    type: StorefrontSectionType.PROMOTIONAL,
    title: 'Seasonal Studio Upgrade Offer',
    subtitle: 'Save 15% on your first hardware bundle with code WELCOME15 at checkout.',
    isVisible: true,
    sortOrder: 3,
    settings: {
      badge: 'Limited Promotion',
      couponCode: 'WELCOME15',
      ctaLabel: 'Shop Eligible Gear',
      ctaUrl: '/products',
      backgroundImageUrl: '',
    },
  },
  {
    type: StorefrontSectionType.PRODUCT_DISPLAY,
    title: 'Trending Now',
    subtitle: null,
    isVisible: true,
    sortOrder: 4,
    settings: {
      source: 'trending',
      maxItems: 4,
      columns: 4,
      showPrice: true,
      showRating: true,
      viewMoreLabel: 'View more',
      viewMoreUrl: '/products?trending=true',
    },
  },
  {
    type: StorefrontSectionType.PRODUCT_DISPLAY,
    title: 'Best Sellers',
    subtitle: null,
    isVisible: true,
    sortOrder: 5,
    settings: {
      source: 'best_sellers',
      maxItems: 4,
      columns: 4,
      showPrice: true,
      showRating: true,
      viewMoreLabel: 'View more',
      viewMoreUrl: '/products',
    },
  },
  {
    type: StorefrontSectionType.PRODUCT_DISPLAY,
    title: 'New Arrivals',
    subtitle: null,
    isVisible: true,
    sortOrder: 6,
    settings: {
      source: 'new_arrivals',
      maxItems: 4,
      columns: 4,
      showPrice: true,
      showRating: true,
      viewMoreLabel: 'View more',
      viewMoreUrl: '/products',
    },
  },
];

export const DEFAULT_STATIC_PAGES = [
  {
    slug: 'contact',
    title: 'Contact & Support',
    pageType: 'contact' as const,
    content:
      'Need assistance with an order, warranty claim, or carrier tracking? Use the support request form below and our operations team will reply within one business day.',
    metaTitle: 'Contact & Support | Aether Commerce',
    metaDescription: 'Reach Aether Commerce customer support for orders and warranties.',
    isPublished: true,
    showInFooter: true,
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    pageType: 'standard' as const,
    content:
      'We collect only the personal and shipping details required to fulfill your physical orders, verify payments securely, and provide customer support. Passwords are hashed using Argon2id and raw payment card numbers are never stored on our servers.',
    metaTitle: 'Privacy Policy | Aether Commerce',
    metaDescription: 'Privacy Policy and data protection practices.',
    isPublished: true,
    showInFooter: true,
  },
  {
    slug: 'terms',
    title: 'Terms and Conditions',
    pageType: 'standard' as const,
    content:
      'All orders placed on our storefront are subject to real-time inventory availability, server-side payment verification, and carrier delivery timelines. Eligible returns may be requested within 30 days of confirmed delivery.',
    metaTitle: 'Terms and Conditions | Aether Commerce',
    metaDescription: 'Terms of sale, shipping, and returns.',
    isPublished: true,
    showInFooter: true,
  },
];
