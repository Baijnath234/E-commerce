import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(
      `CREATE TYPE "user_status_enum" AS ENUM ('active', 'inactive', 'suspended')`,
    );
    await queryRunner.query(
      `CREATE TYPE "product_status_enum" AS ENUM ('draft', 'active', 'archived')`,
    );
    await queryRunner.query(
      `CREATE TYPE "inventory_movement_type_enum" AS ENUM ('restock', 'sale', 'reservation', 'release', 'adjustment', 'return')`,
    );
    await queryRunner.query(
      `CREATE TYPE "coupon_discount_type_enum" AS ENUM ('percentage', 'fixed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "order_status_enum" AS ENUM ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'return_requested', 'refunded')`,
    );
    await queryRunner.query(
      `CREATE TYPE "order_payment_status_enum" AS ENUM ('pending', 'authorized', 'paid', 'failed', 'partially_refunded', 'refunded')`,
    );
    await queryRunner.query(
      `CREATE TYPE "payment_status_enum" AS ENUM ('pending', 'authorized', 'succeeded', 'failed', 'refunded')`,
    );
    await queryRunner.query(
      `CREATE TYPE "refund_status_enum" AS ENUM ('pending', 'succeeded', 'failed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "shipment_status_enum" AS ENUM ('pending', 'packed', 'in_transit', 'out_for_delivery', 'delivered', 'failed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "notification_type_enum" AS ENUM ('order_confirmation', 'payment_update', 'shipment_update', 'low_stock', 'system')`,
    );

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "email" varchar(255) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "first_name" varchar(100) NOT NULL,
        "last_name" varchar(100) NOT NULL,
        "phone" varchar(30),
        "avatar_url" varchar(500),
        "status" "user_status_enum" NOT NULL DEFAULT 'active',
        "email_verified" boolean NOT NULL DEFAULT false,
        "email_verification_token_hash" varchar(128),
        "password_reset_token_hash" varchar(128),
        "password_reset_expires_at" TIMESTAMPTZ,
        "last_login_at" TIMESTAMPTZ,
        "push_token" varchar(255),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_users_email" ON "users" ("email");
    `);

    await queryRunner.query(`
      CREATE TABLE "roles" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "name" varchar(64) NOT NULL,
        "description" varchar(255),
        "is_system" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_roles_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_roles_name" ON "roles" ("name");

      CREATE TABLE "permissions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "code" varchar(100) NOT NULL,
        "resource" varchar(100) NOT NULL,
        "action" varchar(50) NOT NULL,
        "description" varchar(255),
        CONSTRAINT "PK_permissions_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_permissions_code" ON "permissions" ("code");

      CREATE TABLE "user_roles" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "role_id" uuid NOT NULL REFERENCES "roles"("id") ON DELETE CASCADE,
        CONSTRAINT "PK_user_roles_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_user_roles_unique" ON "user_roles" ("user_id", "role_id");

      CREATE TABLE "role_permissions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "role_id" uuid NOT NULL REFERENCES "roles"("id") ON DELETE CASCADE,
        "permission_id" uuid NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE,
        CONSTRAINT "PK_role_permissions_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_role_permissions_unique" ON "role_permissions" ("role_id", "permission_id");

      CREATE TABLE "refresh_tokens" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "token_hash" varchar(128) NOT NULL,
        "family_id" uuid NOT NULL,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "revoked_at" TIMESTAMPTZ,
        "replaced_by_token_id" uuid,
        "ip_address" varchar(64),
        "user_agent" varchar(500),
        CONSTRAINT "PK_refresh_tokens_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_refresh_tokens_user" ON "refresh_tokens" ("user_id");
      CREATE UNIQUE INDEX "IDX_refresh_tokens_hash" ON "refresh_tokens" ("token_hash");
      CREATE INDEX "IDX_refresh_tokens_family" ON "refresh_tokens" ("family_id");

      CREATE TABLE "addresses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "label" varchar(64),
        "full_name" varchar(150) NOT NULL,
        "phone" varchar(30) NOT NULL,
        "line1" varchar(255) NOT NULL,
        "line2" varchar(255),
        "city" varchar(100) NOT NULL,
        "state" varchar(100) NOT NULL,
        "postal_code" varchar(30) NOT NULL,
        "country_code" varchar(2) NOT NULL,
        "is_default_shipping" boolean NOT NULL DEFAULT false,
        "is_default_billing" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_addresses_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_addresses_user" ON "addresses" ("user_id");
    `);

    await queryRunner.query(`
      CREATE TABLE "brands" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "name" varchar(120) NOT NULL,
        "slug" varchar(140) NOT NULL,
        "description" text,
        "logo_url" varchar(500),
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_brands_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_brands_name" ON "brands" ("name");
      CREATE UNIQUE INDEX "IDX_brands_slug" ON "brands" ("slug");

      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "name" varchar(120) NOT NULL,
        "slug" varchar(140) NOT NULL,
        "description" text,
        "image_url" varchar(500),
        "parent_id" uuid REFERENCES "categories"("id") ON DELETE SET NULL,
        "sort_order" int NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_categories_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_categories_slug" ON "categories" ("slug");
      CREATE INDEX "IDX_categories_parent" ON "categories" ("parent_id");

      CREATE TABLE "products" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "name" varchar(200) NOT NULL,
        "slug" varchar(220) NOT NULL,
        "sku" varchar(80) NOT NULL,
        "short_description" varchar(500),
        "description" text NOT NULL,
        "base_price" numeric(12,2) NOT NULL CHECK ("base_price" >= 0),
        "compare_at_price" numeric(12,2) CHECK ("compare_at_price" IS NULL OR "compare_at_price" >= 0),
        "brand_id" uuid REFERENCES "brands"("id") ON DELETE SET NULL,
        "status" "product_status_enum" NOT NULL DEFAULT 'active',
        "is_featured" boolean NOT NULL DEFAULT false,
        "is_trending" boolean NOT NULL DEFAULT false,
        "sales_count" int NOT NULL DEFAULT 0,
        "rating_avg" numeric(3,2) NOT NULL DEFAULT 0.00,
        "review_count" int NOT NULL DEFAULT 0,
        "meta_title" varchar(160),
        "meta_description" varchar(320),
        "attributes" jsonb NOT NULL DEFAULT '{}',
        CONSTRAINT "PK_products_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_products_slug" ON "products" ("slug");
      CREATE UNIQUE INDEX "IDX_products_sku" ON "products" ("sku");
      CREATE INDEX "IDX_products_brand" ON "products" ("brand_id");

      CREATE TABLE "product_categories" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
        "category_id" uuid NOT NULL REFERENCES "categories"("id") ON DELETE CASCADE,
        CONSTRAINT "PK_product_categories_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_product_categories_unique" ON "product_categories" ("product_id", "category_id");

      CREATE TABLE "product_variants" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
        "sku" varchar(80) NOT NULL,
        "name" varchar(160) NOT NULL,
        "price" numeric(12,2) NOT NULL CHECK ("price" >= 0),
        "compare_at_price" numeric(12,2) CHECK ("compare_at_price" IS NULL OR "compare_at_price" >= 0),
        "size" varchar(50),
        "color" varchar(50),
        "weight_grams" int,
        "options" jsonb NOT NULL DEFAULT '{}',
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_product_variants_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_product_variants_sku" ON "product_variants" ("sku");
      CREATE INDEX "IDX_product_variants_product" ON "product_variants" ("product_id");

      CREATE TABLE "product_images" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
        "url" varchar(500) NOT NULL,
        "alt_text" varchar(200),
        "sort_order" int NOT NULL DEFAULT 0,
        "is_primary" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_product_images_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_product_images_product" ON "product_images" ("product_id");

      CREATE TABLE "inventory" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "variant_id" uuid NOT NULL REFERENCES "product_variants"("id") ON DELETE CASCADE,
        "quantity_on_hand" int NOT NULL DEFAULT 0 CHECK ("quantity_on_hand" >= 0),
        "quantity_reserved" int NOT NULL DEFAULT 0 CHECK ("quantity_reserved" >= 0),
        "low_stock_threshold" int NOT NULL DEFAULT 10 CHECK ("low_stock_threshold" >= 0),
        "warehouse_location" varchar(100),
        CONSTRAINT "PK_inventory_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_inventory_variant" ON "inventory" ("variant_id");

      CREATE TABLE "inventory_movements" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "inventory_id" uuid NOT NULL REFERENCES "inventory"("id") ON DELETE CASCADE,
        "type" "inventory_movement_type_enum" NOT NULL,
        "quantity_delta" int NOT NULL,
        "quantity_after" int NOT NULL,
        "reference_type" varchar(50),
        "reference_id" uuid,
        "actor_user_id" uuid,
        "reason" varchar(255),
        CONSTRAINT "PK_inventory_movements_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_inventory_movements_inventory" ON "inventory_movements" ("inventory_id");
    `);

    await queryRunner.query(`
      CREATE TABLE "carts" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "user_id" uuid REFERENCES "users"("id") ON DELETE CASCADE,
        "session_id" varchar(128),
        "coupon_code" varchar(64),
        CONSTRAINT "PK_carts_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_carts_user" ON "carts" ("user_id");
      CREATE UNIQUE INDEX "IDX_carts_session" ON "carts" ("session_id");

      CREATE TABLE "cart_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "cart_id" uuid NOT NULL REFERENCES "carts"("id") ON DELETE CASCADE,
        "variant_id" uuid NOT NULL REFERENCES "product_variants"("id") ON DELETE CASCADE,
        "quantity" int NOT NULL CHECK ("quantity" > 0),
        "unit_price_snapshot" numeric(12,2) NOT NULL,
        CONSTRAINT "PK_cart_items_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_cart_items_unique" ON "cart_items" ("cart_id", "variant_id");

      CREATE TABLE "wishlists" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "PK_wishlists_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_wishlists_user" ON "wishlists" ("user_id");

      CREATE TABLE "wishlist_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "wishlist_id" uuid NOT NULL REFERENCES "wishlists"("id") ON DELETE CASCADE,
        "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
        CONSTRAINT "PK_wishlist_items_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_wishlist_items_unique" ON "wishlist_items" ("wishlist_id", "product_id");

      CREATE TABLE "shipping_zones" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "name" varchar(120) NOT NULL,
        "countries" jsonb NOT NULL DEFAULT '[]',
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_shipping_zones_id" PRIMARY KEY ("id")
      );

      CREATE TABLE "shipping_methods" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "zone_id" uuid NOT NULL REFERENCES "shipping_zones"("id") ON DELETE CASCADE,
        "name" varchar(120) NOT NULL,
        "description" varchar(255),
        "carrier" varchar(80) NOT NULL,
        "rate" numeric(12,2) NOT NULL CHECK ("rate" >= 0),
        "free_shipping_threshold" numeric(12,2),
        "estimated_days_min" int NOT NULL DEFAULT 2,
        "estimated_days_max" int NOT NULL DEFAULT 5,
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_shipping_methods_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_shipping_methods_zone" ON "shipping_methods" ("zone_id");

      CREATE TABLE "coupons" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "code" varchar(64) NOT NULL,
        "description" varchar(255),
        "discount_type" "coupon_discount_type_enum" NOT NULL,
        "discount_value" numeric(12,2) NOT NULL CHECK ("discount_value" > 0),
        "min_order_amount" numeric(12,2),
        "max_discount_amount" numeric(12,2),
        "usage_limit" int,
        "usage_limit_per_user" int,
        "usage_count" int NOT NULL DEFAULT 0,
        "starts_at" TIMESTAMPTZ,
        "expires_at" TIMESTAMPTZ,
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_coupons_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_coupons_code" ON "coupons" ("code");
    `);

    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "order_number" varchar(40) NOT NULL,
        "idempotency_key" varchar(128) NOT NULL,
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
        "status" "order_status_enum" NOT NULL DEFAULT 'pending',
        "payment_status" "order_payment_status_enum" NOT NULL DEFAULT 'pending',
        "currency" varchar(3) NOT NULL DEFAULT 'USD',
        "subtotal" numeric(12,2) NOT NULL CHECK ("subtotal" >= 0),
        "discount_total" numeric(12,2) NOT NULL DEFAULT 0.00 CHECK ("discount_total" >= 0),
        "tax_total" numeric(12,2) NOT NULL DEFAULT 0.00 CHECK ("tax_total" >= 0),
        "shipping_total" numeric(12,2) NOT NULL DEFAULT 0.00 CHECK ("shipping_total" >= 0),
        "grand_total" numeric(12,2) NOT NULL CHECK ("grand_total" >= 0),
        "coupon_code" varchar(64),
        "shipping_method_id" uuid,
        "shipping_address" jsonb NOT NULL,
        "billing_address" jsonb NOT NULL,
        "notes" text,
        "return_reason" text,
        CONSTRAINT "PK_orders_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_orders_number" ON "orders" ("order_number");
      CREATE UNIQUE INDEX "IDX_orders_idempotency" ON "orders" ("idempotency_key");
      CREATE INDEX "IDX_orders_user" ON "orders" ("user_id");

      CREATE TABLE "coupon_usages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "coupon_id" uuid NOT NULL REFERENCES "coupons"("id") ON DELETE CASCADE,
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
        "discount_applied" numeric(12,2) NOT NULL,
        CONSTRAINT "PK_coupon_usages_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_coupon_usages_unique" ON "coupon_usages" ("coupon_id", "order_id");

      CREATE TABLE "order_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
        "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE RESTRICT,
        "variant_id" uuid NOT NULL REFERENCES "product_variants"("id") ON DELETE RESTRICT,
        "sku" varchar(80) NOT NULL,
        "product_name" varchar(200) NOT NULL,
        "variant_name" varchar(160) NOT NULL,
        "quantity" int NOT NULL CHECK ("quantity" > 0),
        "unit_price" numeric(12,2) NOT NULL CHECK ("unit_price" >= 0),
        "line_total" numeric(12,2) NOT NULL,
        CONSTRAINT "PK_order_items_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_order_items_order" ON "order_items" ("order_id");

      CREATE TABLE "payments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
        "provider" varchar(50) NOT NULL,
        "provider_payment_id" varchar(160) NOT NULL,
        "amount" numeric(12,2) NOT NULL CHECK ("amount" >= 0),
        "currency" varchar(3) NOT NULL DEFAULT 'USD',
        "status" "payment_status_enum" NOT NULL DEFAULT 'pending',
        "failure_reason" varchar(500),
        "metadata" jsonb NOT NULL DEFAULT '{}',
        "verified_at" TIMESTAMPTZ,
        CONSTRAINT "PK_payments_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_payments_order" ON "payments" ("order_id");
      CREATE UNIQUE INDEX "IDX_payments_provider_id" ON "payments" ("provider_payment_id");

      CREATE TABLE "refunds" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "payment_id" uuid NOT NULL REFERENCES "payments"("id") ON DELETE CASCADE,
        "provider_refund_id" varchar(160),
        "amount" numeric(12,2) NOT NULL CHECK ("amount" > 0),
        "reason" varchar(300) NOT NULL,
        "status" "refund_status_enum" NOT NULL DEFAULT 'pending',
        "processed_by_user_id" uuid,
        CONSTRAINT "PK_refunds_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_refunds_payment" ON "refunds" ("payment_id");

      CREATE TABLE "shipments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
        "carrier" varchar(80) NOT NULL,
        "tracking_number" varchar(120),
        "tracking_url" varchar(500),
        "status" "shipment_status_enum" NOT NULL DEFAULT 'pending',
        "shipped_at" TIMESTAMPTZ,
        "delivered_at" TIMESTAMPTZ,
        "events" jsonb NOT NULL DEFAULT '[]',
        CONSTRAINT "PK_shipments_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_shipments_order" ON "shipments" ("order_id");
      CREATE INDEX "IDX_shipments_tracking" ON "shipments" ("tracking_number");

      CREATE TABLE "reviews" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "rating" int NOT NULL CHECK ("rating" >= 1 AND "rating" <= 5),
        "title" varchar(160),
        "comment" text NOT NULL,
        "is_verified_purchase" boolean NOT NULL DEFAULT false,
        "is_approved" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_reviews_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_reviews_unique" ON "reviews" ("user_id", "product_id");

      CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "type" "notification_type_enum" NOT NULL DEFAULT 'system',
        "title" varchar(200) NOT NULL,
        "message" text NOT NULL,
        "data" jsonb NOT NULL DEFAULT '{}',
        "is_read" boolean NOT NULL DEFAULT false,
        "read_at" TIMESTAMPTZ,
        CONSTRAINT "PK_notifications_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_notifications_user" ON "notifications" ("user_id");

      CREATE TABLE "store_settings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "key" varchar(100) NOT NULL,
        "group" varchar(60) NOT NULL,
        "value" jsonb NOT NULL,
        "description" varchar(255),
        CONSTRAINT "PK_store_settings_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_store_settings_key" ON "store_settings" ("key");

      CREATE TABLE "audit_logs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "actor_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "action" varchar(120) NOT NULL,
        "resource" varchar(100) NOT NULL,
        "resource_id" varchar(100),
        "changes" jsonb,
        "ip_address" varchar(64),
        "user_agent" varchar(500),
        "request_id" varchar(64),
        CONSTRAINT "PK_audit_logs_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_audit_logs_actor" ON "audit_logs" ("actor_user_id");
      CREATE INDEX "IDX_audit_logs_resource" ON "audit_logs" ("resource");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const tables = [
      'audit_logs',
      'store_settings',
      'notifications',
      'reviews',
      'shipments',
      'refunds',
      'payments',
      'order_items',
      'coupon_usages',
      'orders',
      'coupons',
      'shipping_methods',
      'shipping_zones',
      'wishlist_items',
      'wishlists',
      'cart_items',
      'carts',
      'inventory_movements',
      'inventory',
      'product_images',
      'product_variants',
      'product_categories',
      'products',
      'categories',
      'brands',
      'addresses',
      'refresh_tokens',
      'role_permissions',
      'user_roles',
      'permissions',
      'roles',
      'users',
    ];
    for (const table of tables) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}" CASCADE`);
    }
    const enums = [
      'notification_type_enum',
      'shipment_status_enum',
      'refund_status_enum',
      'payment_status_enum',
      'order_payment_status_enum',
      'order_status_enum',
      'coupon_discount_type_enum',
      'inventory_movement_type_enum',
      'product_status_enum',
      'user_status_enum',
    ];
    for (const e of enums) {
      await queryRunner.query(`DROP TYPE IF EXISTS "${e}"`);
    }
  }
}
