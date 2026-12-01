export * from './base.entity';
export * from './user.entity';
export * from './role.entity';
export * from './permission.entity';
export * from './user-role.entity';
export * from './role-permission.entity';
export * from './refresh-token.entity';
export * from './address.entity';
export * from './brand.entity';
export * from './category.entity';
export * from './product.entity';
export * from './product-category.entity';
export * from './product-variant.entity';
export * from './product-image.entity';
export * from './inventory.entity';
export * from './inventory-movement.entity';
export * from './cart.entity';
export * from './cart-item.entity';
export * from './wishlist.entity';
export * from './wishlist-item.entity';
export * from './shipping-zone.entity';
export * from './shipping-method.entity';
export * from './coupon.entity';
export * from './coupon-usage.entity';
export * from './order.entity';
export * from './order-item.entity';
export * from './payment.entity';
export * from './refund.entity';
export * from './shipment.entity';
export * from './review.entity';
export * from './notification.entity';
export * from './store-setting.entity';
export * from './audit-log.entity';
export * from './storefront-config.entity';
export * from './storefront-section.entity';
export * from './storefront-page.entity';

import { User } from './user.entity';
import { Role } from './role.entity';
import { Permission } from './permission.entity';
import { UserRole } from './user-role.entity';
import { RolePermission } from './role-permission.entity';
import { RefreshToken } from './refresh-token.entity';
import { Address } from './address.entity';
import { Brand } from './brand.entity';
import { Category } from './category.entity';
import { Product } from './product.entity';
import { ProductCategory } from './product-category.entity';
import { ProductVariant } from './product-variant.entity';
import { ProductImage } from './product-image.entity';
import { Inventory } from './inventory.entity';
import { InventoryMovement } from './inventory-movement.entity';
import { Cart } from './cart.entity';
import { CartItem } from './cart-item.entity';
import { Wishlist } from './wishlist.entity';
import { WishlistItem } from './wishlist-item.entity';
import { ShippingZone } from './shipping-zone.entity';
import { ShippingMethod } from './shipping-method.entity';
import { Coupon } from './coupon.entity';
import { CouponUsage } from './coupon-usage.entity';
import { Order } from './order.entity';
import { OrderItem } from './order-item.entity';
import { Payment } from './payment.entity';
import { Refund } from './refund.entity';
import { Shipment } from './shipment.entity';
import { Review } from './review.entity';
import { Notification } from './notification.entity';
import { StoreSetting } from './store-setting.entity';
import { AuditLog } from './audit-log.entity';
import { StorefrontConfig } from './storefront-config.entity';
import { StorefrontSection } from './storefront-section.entity';
import { StorefrontPage } from './storefront-page.entity';

export const ALL_ENTITIES = [
  User,
  Role,
  Permission,
  UserRole,
  RolePermission,
  RefreshToken,
  Address,
  Brand,
  Category,
  Product,
  ProductCategory,
  ProductVariant,
  ProductImage,
  Inventory,
  InventoryMovement,
  Cart,
  CartItem,
  Wishlist,
  WishlistItem,
  ShippingZone,
  ShippingMethod,
  Coupon,
  CouponUsage,
  Order,
  OrderItem,
  Payment,
  Refund,
  Shipment,
  Review,
  Notification,
  StoreSetting,
  AuditLog,
  StorefrontConfig,
  StorefrontSection,
  StorefrontPage,
];
