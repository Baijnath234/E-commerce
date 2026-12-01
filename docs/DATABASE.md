# Database Architecture & Entity Relationships

## Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned_to
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : granted_by
    users ||--o{ refresh_tokens : owns
    users ||--o{ addresses : has
    users ||--o| carts : owns
    users ||--o| wishlists : owns
    users ||--o{ orders : places
    users ||--o{ reviews : writes
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : performs

    brands ||--o{ products : manufactures
    products ||--o{ product_variants : has
    products ||--o{ product_images : displays
    products ||--o{ product_categories : categorized_in
    categories ||--o{ product_categories : contains
    categories ||--o{ categories : parent_of

    product_variants ||--|| inventory : tracked_by
    inventory ||--o{ inventory_movements : records

    carts ||--o{ cart_items : contains
    product_variants ||--o{ cart_items : referenced_in

    wishlists ||--o{ wishlist_items : contains
    products ||--o{ wishlist_items : saved_in

    orders ||--o{ order_items : contains
    orders ||--o{ payments : paid_by
    payments ||--o{ refunds : refunded_by
    orders ||--o{ shipments : shipped_via
    orders ||--o{ coupon_usages : applies
    coupons ||--o{ coupon_usages : tracked_in
```

## Core Tables & Constraints

1. **RBAC & Users**: `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `refresh_tokens`, `addresses`
2. **Catalog**: `brands`, `categories` (self-referencing `parent_id`), `products` (soft-deletable), `product_categories`, `product_variants` (unique `sku`), `product_images`
3. **Inventory**: `inventory` (`variant_id` unique FK, `quantity_on_hand >= 0`, `quantity_reserved >= 0`), `inventory_movements` (immutable ledger)
4. **Shopping**: `carts`, `cart_items` (unique `(cart_id, variant_id)`), `wishlists`, `wishlist_items` (unique `(wishlist_id, product_id)`)
5. **Orders & Fulfillment**: `orders` (unique `order_number`, unique `idempotency_key`), `order_items`, `payments`, `refunds`, `shipments`, `shipping_zones`, `shipping_methods`, `coupons`, `coupon_usages`
6. **Engagement & Governance**: `reviews` (unique `(user_id, product_id)`), `notifications`, `store_settings` (unique `key`), `audit_logs`
