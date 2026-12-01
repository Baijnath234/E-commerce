export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  requestId: string;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  emailVerified: boolean;
  status: string;
  roles: string[];
  permissions: string[];
}

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: UserProfile;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  logoUrl?: string | null;
  isActive: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  sortOrder: number;
  isActive: boolean;
  children?: Category[];
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  name: string;
  price: string;
  compareAtPrice?: string | null;
  size?: string | null;
  color?: string | null;
  options: Record<string, string>;
  inventory?: {
    id: string;
    quantityOnHand: number;
    quantityReserved: number;
    lowStockThreshold: number;
  };
}

export interface ProductImage {
  id: string;
  url: string;
  altText?: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription?: string | null;
  description: string;
  basePrice: string;
  compareAtPrice?: string | null;
  brandId?: string | null;
  brand?: Brand | null;
  status: 'draft' | 'active' | 'archived';
  isFeatured: boolean;
  isTrending: boolean;
  salesCount: number;
  ratingAvg: string;
  reviewCount: number;
  metaTitle?: string | null;
  metaDescription?: string | null;
  images: ProductImage[];
  variants: ProductVariant[];
  productCategories?: Array<{ categoryId: string; category: Category }>;
  relatedProducts?: Product[];
}

export interface CartItem {
  id: string;
  variantId: string;
  quantity: number;
  unitPriceSnapshot: string;
  variant: ProductVariant & { product: Product };
}

export interface CartSummary {
  id: string;
  couponCode: string | null;
  items: CartItem[];
  subtotal: number;
  discountTotal: number;
  estimatedTax: number;
  estimatedShipping: number;
  grandTotal: number;
}

export interface Address {
  id: string;
  label?: string | null;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  countryCode: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  currency: string;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  shippingTotal: string;
  grandTotal: string;
  couponCode?: string | null;
  shippingAddress: Record<string, string>;
  billingAddress: Record<string, string>;
  createdAt: string;
  user?: UserProfile;
  items: OrderItem[];
  payments?: Array<{
    id: string;
    provider: string;
    providerPaymentId: string;
    amount: string;
    status: string;
  }>;
  shipments?: Array<{
    id: string;
    carrier: string;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
    status: string;
    events: Array<{ status: string; location?: string; timestamp: string; message: string }>;
  }>;
}

export interface ShippingMethod {
  id: string;
  name: string;
  description?: string | null;
  carrier: string;
  rate: string;
  freeShippingThreshold?: string | null;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
}

export interface Coupon {
  id: string;
  code: string;
  description?: string | null;
  discountType: 'percentage' | 'fixed';
  discountValue: string;
  minOrderAmount?: string | null;
  maxDiscountAmount?: string | null;
  usageLimit?: number | null;
  usageCount: number;
  expiresAt?: string | null;
  isActive: boolean;
}

export interface StorefrontColorPalette {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  textPrimary: string;
  textSecondary: string;
}

export interface StorefrontBrandingConfig {
  siteName: string;
  tagline: string;
  logoUrl: string | null;
  darkLogoUrl: string | null;
  faviconUrl: string | null;
}

export interface StorefrontThemeConfig {
  defaultMode: 'light' | 'dark' | 'system';
  allowThemeToggle: boolean;
  fontFamilyHeading: string;
  fontFamilyBody: string;
  lightPalette: StorefrontColorPalette;
  darkPalette: StorefrontColorPalette;
}

export interface StorefrontNavItem {
  id: string;
  label: string;
  url: string;
  openInNewTab: boolean;
  isVisible: boolean;
  sortOrder: number;
}

export interface StorefrontHeaderConfig {
  announcementEnabled: boolean;
  announcementText: string;
  announcementBgColor: string;
  announcementTextColor: string;
  showSearch: boolean;
  showAccount: boolean;
  navigationLinks: StorefrontNavItem[];
}

export interface StorefrontFooterColumn {
  id: string;
  title: string;
  links: Array<{ label: string; url: string }>;
}

export interface StorefrontFooterConfig {
  aboutText: string;
  copyrightText: string;
  newsletterEnabled: boolean;
  newsletterTitle: string;
  columns: StorefrontFooterColumn[];
  socialLinks: Array<{ platform: string; url: string }>;
}

export type StorefrontSectionType =
  'hero' | 'banner' | 'promotional' | 'categories' | 'product_display';

export interface StorefrontSection {
  id: string;
  type: StorefrontSectionType;
  title: string;
  subtitle?: string | null;
  isVisible: boolean;
  sortOrder: number;
  settings: Record<string, unknown>;
}

export interface StorefrontPageRecord {
  id: string;
  slug: string;
  title: string;
  content: string;
  pageType: 'standard' | 'contact';
  metaTitle?: string | null;
  metaDescription?: string | null;
  isPublished: boolean;
  showInFooter: boolean;
}

export interface StorefrontConfigPayload {
  id: string;
  status: 'draft' | 'published';
  version: number;
  publishedVersion?: number | null;
  publishedAt?: string | null;
  lastPublishedAt?: string | null;
  branding: StorefrontBrandingConfig;
  theme: StorefrontThemeConfig;
  header: StorefrontHeaderConfig;
  footer: StorefrontFooterConfig;
  sections: StorefrontSection[];
  pages?: Array<Pick<StorefrontPageRecord, 'id' | 'slug' | 'title' | 'pageType'>>;
}
