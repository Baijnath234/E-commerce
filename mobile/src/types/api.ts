export interface ProductImage {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary?: boolean;
  sortOrder?: number;
}

export interface ProductInventory {
  quantityOnHand: number;
  quantityReserved: number;
  lowStockThreshold?: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  price: string | number;
  compareAtPrice?: string | number | null;
  size?: string | null;
  color?: string | null;
  options?: Record<string, string> | null;
  isActive?: boolean;
  inventory?: ProductInventory | null;
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  isActive?: boolean;
}

export interface BrandSummary {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  logoUrl?: string | null;
  isActive?: boolean;
}

export interface ProductItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string | null;
  basePrice: string | number;
  compareAtPrice?: string | number | null;
  ratingAvg?: string | number | null;
  ratingCount?: number | null;
  salesCount?: number | null;
  isFeatured?: boolean;
  isTrending?: boolean;
  status?: string;
  brand?: BrandSummary | null;
  images?: ProductImage[];
  variants?: ProductVariant[];
  productCategories?: Array<{ categoryId: string; category?: CategorySummary }>;
  relatedProducts?: ProductItem[];
}

export interface StorefrontSection {
  id: string;
  type: string;
  title?: string | null;
  subtitle?: string | null;
  isVisible: boolean;
  sortOrder: number;
  settings?: Record<string, unknown>;
}

export interface StorefrontPublished {
  branding?: {
    siteName?: string;
    tagline?: string;
    logoUrl?: string | null;
  };
  theme?: Record<string, unknown>;
  sections?: StorefrontSection[];
}

export interface ShippingMethod {
  id: string;
  name: string;
  description?: string | null;
  carrier: string;
  rate: string | number;
  freeShippingThreshold?: string | number | null;
  estimatedDaysMin?: number | null;
  estimatedDaysMax?: number | null;
}

export interface UserAddress {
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
  isDefaultShipping?: boolean;
}

export interface OrderItemSummary {
  id: string;
  variantId: string;
  productName: string;
  variantName?: string | null;
  sku?: string;
  quantity: number;
  unitPrice: string | number;
  lineTotal: string | number;
  imageUrl?: string | null;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  subtotal: string | number;
  discountTotal: string | number;
  shippingTotal: string | number;
  taxTotal: string | number;
  grandTotal: string | number;
  shippingAddress?: Record<string, string>;
  createdAt: string;
  items?: OrderItemSummary[];
  shipments?: Array<{
    id: string;
    carrier: string;
    trackingNumber?: string | null;
    status: string;
  }>;
}

export interface NotificationEntry {
  id: string;
  title: string;
  message: string;
  type?: string;
  isRead: boolean;
  createdAt: string;
  data?: Record<string, unknown>;
}
