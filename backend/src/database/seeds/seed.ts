import * as argon2 from 'argon2';
import { AppDataSource } from '../data-source';
import {
  Role,
  Permission,
  RolePermission,
  User,
  UserRole,
  UserStatus,
  Brand,
  Category,
  Product,
  ProductStatus,
  ProductCategory,
  ProductVariant,
  ProductImage,
  Inventory,
  InventoryMovement,
  InventoryMovementType,
  ShippingZone,
  ShippingMethod,
  Coupon,
  CouponDiscountType,
  StoreSetting,
  StorefrontConfig,
  StorefrontConfigStatus,
  StorefrontPage,
  StorefrontSection,
} from '../entities';
import {
  DEFAULT_BRANDING,
  DEFAULT_FOOTER,
  DEFAULT_HEADER,
  DEFAULT_SECTIONS,
  DEFAULT_STATIC_PAGES,
  DEFAULT_THEME,
} from '../../modules/storefront/storefront-defaults';

const PERMISSIONS = [
  { code: 'dashboard:read', resource: 'dashboard', action: 'read' },
  { code: 'products:read', resource: 'products', action: 'read' },
  { code: 'products:write', resource: 'products', action: 'write' },
  { code: 'categories:write', resource: 'categories', action: 'write' },
  { code: 'brands:write', resource: 'brands', action: 'write' },
  { code: 'orders:read', resource: 'orders', action: 'read' },
  { code: 'orders:write', resource: 'orders', action: 'write' },
  { code: 'customers:read', resource: 'customers', action: 'read' },
  { code: 'customers:write', resource: 'customers', action: 'write' },
  { code: 'inventory:read', resource: 'inventory', action: 'read' },
  { code: 'inventory:write', resource: 'inventory', action: 'write' },
  { code: 'coupons:write', resource: 'coupons', action: 'write' },
  { code: 'payments:read', resource: 'payments', action: 'read' },
  { code: 'payments:refund', resource: 'payments', action: 'refund' },
  { code: 'shipping:write', resource: 'shipping', action: 'write' },
  { code: 'reports:read', resource: 'reports', action: 'read' },
  { code: 'settings:write', resource: 'settings', action: 'write' },
  { code: 'roles:write', resource: 'roles', action: 'write' },
  { code: 'audit_logs:read', resource: 'audit_logs', action: 'read' },
  { code: 'storefront:read', resource: 'storefront', action: 'read' },
  { code: 'storefront:write', resource: 'storefront', action: 'write' },
];

async function seed() {
  await AppDataSource.initialize();
  try {
    const permRepo = AppDataSource.getRepository(Permission);
    const roleRepo = AppDataSource.getRepository(Role);
    const rpRepo = AppDataSource.getRepository(RolePermission);
    const userRepo = AppDataSource.getRepository(User);
    const urRepo = AppDataSource.getRepository(UserRole);

    const savedPerms: Permission[] = [];
    for (const p of PERMISSIONS) {
      let existing = await permRepo.findOne({ where: { code: p.code } });
      if (!existing) {
        existing = await permRepo.save(permRepo.create(p));
      }
      savedPerms.push(existing);
    }

    const ensureRole = async (name: string, description: string, perms: Permission[]) => {
      let role = await roleRepo.findOne({ where: { name } });
      if (!role) {
        role = await roleRepo.save(roleRepo.create({ name, description, isSystem: true }));
      }
      for (const perm of perms) {
        const exists = await rpRepo.findOne({ where: { roleId: role.id, permissionId: perm.id } });
        if (!exists) {
          await rpRepo.save(rpRepo.create({ roleId: role.id, permissionId: perm.id }));
        }
      }
      return role;
    };

    const superAdminRole = await ensureRole(
      'super_admin',
      'Full platform administrator',
      savedPerms,
    );
    await ensureRole(
      'store_manager',
      'Catalog, inventory, and order manager',
      savedPerms.filter((p) => !['settings:write', 'roles:write'].includes(p.code)),
    );
    const customerRole = await ensureRole('customer', 'Standard storefront customer', []);

    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@aethercommerce.io';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456!';
    let admin = await userRepo.findOne({ where: { email: adminEmail } });
    if (!admin) {
      admin = await userRepo.save(
        userRepo.create({
          email: adminEmail,
          passwordHash: await argon2.hash(adminPassword),
          firstName: 'Platform',
          lastName: 'Admin',
          status: UserStatus.ACTIVE,
          emailVerified: true,
        }),
      );
      await urRepo.save(urRepo.create({ userId: admin.id, roleId: superAdminRole.id }));
    }

    const customerEmail = process.env.SEED_CUSTOMER_EMAIL || 'customer@aethercommerce.io';
    const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || 'Customer@123456!';
    let customer = await userRepo.findOne({ where: { email: customerEmail } });
    if (!customer) {
      customer = await userRepo.save(
        userRepo.create({
          email: customerEmail,
          passwordHash: await argon2.hash(customerPassword),
          firstName: 'Alex',
          lastName: 'Mercer',
          status: UserStatus.ACTIVE,
          emailVerified: true,
        }),
      );
      await urRepo.save(urRepo.create({ userId: customer.id, roleId: customerRole.id }));
    }

    // Store settings
    const settingRepo = AppDataSource.getRepository(StoreSetting);
    const defaultSettings = [
      {
        key: 'store.name',
        group: 'general',
        value: 'Aether Commerce',
        description: 'Store display name',
      },
      {
        key: 'store.currency',
        group: 'currency',
        value: { code: 'USD', symbol: '$' },
        description: 'Default currency',
      },
      {
        key: 'tax.default_rate',
        group: 'tax',
        value: 0.08,
        description: 'Default sales tax rate (8%)',
      },
      {
        key: 'payment.gateway',
        group: 'payment',
        value: { provider: 'stripe', testMode: true },
        description: 'Active payment provider',
      },
      {
        key: 'notifications.email_enabled',
        group: 'notifications',
        value: true,
        description: 'Send transactional emails',
      },
    ];
    for (const s of defaultSettings) {
      const existing = await settingRepo.findOne({ where: { key: s.key } });
      if (!existing) await settingRepo.save(settingRepo.create(s));
    }

    // Shipping Zones & Methods
    const zoneRepo = AppDataSource.getRepository(ShippingZone);
    const methodRepo = AppDataSource.getRepository(ShippingMethod);
    if ((await zoneRepo.count()) === 0) {
      const usZone = await zoneRepo.save(
        zoneRepo.create({ name: 'North America', countries: ['US', 'CA'], isActive: true }),
      );
      const intlZone = await zoneRepo.save(
        zoneRepo.create({
          name: 'International',
          countries: ['GB', 'DE', 'FR', 'AU', 'JP'],
          isActive: true,
        }),
      );
      await methodRepo.save([
        methodRepo.create({
          zoneId: usZone.id,
          name: 'Standard Ground',
          carrier: 'UPS',
          rate: '9.99',
          freeShippingThreshold: '100.00',
          estimatedDaysMin: 3,
          estimatedDaysMax: 5,
        }),
        methodRepo.create({
          zoneId: usZone.id,
          name: 'Express Air',
          carrier: 'FedEx',
          rate: '24.99',
          freeShippingThreshold: '250.00',
          estimatedDaysMin: 1,
          estimatedDaysMax: 2,
        }),
        methodRepo.create({
          zoneId: intlZone.id,
          name: 'International Priority',
          carrier: 'DHL',
          rate: '34.99',
          freeShippingThreshold: '350.00',
          estimatedDaysMin: 5,
          estimatedDaysMax: 10,
        }),
      ]);
    }

    // Coupons
    const couponRepo = AppDataSource.getRepository(Coupon);
    if ((await couponRepo.count()) === 0) {
      await couponRepo.save([
        couponRepo.create({
          code: 'WELCOME15',
          description: '15% off orders over $50',
          discountType: CouponDiscountType.PERCENTAGE,
          discountValue: '15.00',
          minOrderAmount: '50.00',
          maxDiscountAmount: '100.00',
          usageLimit: 1000,
          usageLimitPerUser: 1,
          isActive: true,
        }),
        couponRepo.create({
          code: 'SAVE20',
          description: '$20 off orders over $150',
          discountType: CouponDiscountType.FIXED,
          discountValue: '20.00',
          minOrderAmount: '150.00',
          usageLimit: 500,
          isActive: true,
        }),
      ]);
    }

    // Dev Catalog Seed (only if NODE_ENV !== 'production' and empty)
    const brandRepo = AppDataSource.getRepository(Brand);
    const categoryRepo = AppDataSource.getRepository(Category);
    const productRepo = AppDataSource.getRepository(Product);
    if (process.env.NODE_ENV !== 'production' && (await productRepo.count()) === 0) {
      const [nordic, lumina, apex] = await brandRepo.save([
        brandRepo.create({
          name: 'NordicCraft',
          slug: 'nordiccraft',
          description: 'Minimalist Scandinavian hardware & everyday carry',
        }),
        brandRepo.create({
          name: 'Lumina Audio',
          slug: 'lumina-audio',
          description: 'Precision acoustic instruments',
        }),
        brandRepo.create({
          name: 'Apex Apparel',
          slug: 'apex-apparel',
          description: 'Technical outerwear and essentials',
        }),
      ]);

      const electronics = await categoryRepo.save(
        categoryRepo.create({ name: 'Electronics', slug: 'electronics', sortOrder: 1 }),
      );
      const audio = await categoryRepo.save(
        categoryRepo.create({
          name: 'Audio',
          slug: 'audio',
          parentId: electronics.id,
          sortOrder: 2,
        }),
      );
      const apparel = await categoryRepo.save(
        categoryRepo.create({ name: 'Apparel', slug: 'apparel', sortOrder: 3 }),
      );
      const workspace = await categoryRepo.save(
        categoryRepo.create({ name: 'Workspace', slug: 'workspace', sortOrder: 4 }),
      );

      const seedProducts = [
        {
          name: 'Lumina Studio ANC Headphones',
          slug: 'lumina-studio-anc-headphones',
          sku: 'LUM-ANC-001',
          shortDescription: 'Lossless wireless spatial audio with 45-hour battery life.',
          description:
            'Engineered with custom 40mm beryllium drivers, hybrid adaptive noise cancellation, and machined aluminum yokes for all-day studio comfort.',
          basePrice: '329.00',
          compareAtPrice: '379.00',
          brandId: lumina.id,
          isFeatured: true,
          isTrending: true,
          salesCount: 142,
          categoryIds: [electronics.id, audio.id],
          image:
            'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
          variants: [
            {
              sku: 'LUM-ANC-001-BLK',
              name: 'Matte Obsidian',
              price: '329.00',
              color: 'Obsidian',
              size: 'One Size',
              stock: 45,
            },
            {
              sku: 'LUM-ANC-001-SLV',
              name: 'Brushed Silver',
              price: '329.00',
              color: 'Silver',
              size: 'One Size',
              stock: 28,
            },
          ],
        },
        {
          name: 'NordicCraft Mechanical Keyboard 75%',
          slug: 'nordiccraft-mechanical-keyboard-75',
          sku: 'NC-KB-075',
          shortDescription: 'Gasket-mounted CNC aluminum wireless mechanical keyboard.',
          description:
            'Hot-swappable PCB, PBT double-shot keycaps, tri-mode connectivity, and acoustic silicone dampening for tactile precision.',
          basePrice: '189.00',
          compareAtPrice: '219.00',
          brandId: nordic.id,
          isFeatured: true,
          isTrending: true,
          salesCount: 98,
          categoryIds: [electronics.id, workspace.id],
          image:
            'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80',
          variants: [
            {
              sku: 'NC-KB-075-CHR',
              name: 'Charcoal / Tactile Brown',
              price: '189.00',
              color: 'Charcoal',
              size: '75%',
              stock: 34,
            },
            {
              sku: 'NC-KB-075-SND',
              name: 'Sandstone / Linear Red',
              price: '199.00',
              color: 'Sandstone',
              size: '75%',
              stock: 8,
            },
          ],
        },
        {
          name: 'Apex Gore-Tex Shell Jacket',
          slug: 'apex-gore-tex-shell-jacket',
          sku: 'APX-SHL-010',
          shortDescription: '3-layer waterproof breathable technical shell.',
          description:
            'Seam-taped storm protection with articulated sleeves, AquaGuard zippers, and packable storm hood.',
          basePrice: '265.00',
          compareAtPrice: null,
          brandId: apex.id,
          isFeatured: true,
          isTrending: false,
          salesCount: 64,
          categoryIds: [apparel.id],
          image:
            'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=80',
          variants: [
            {
              sku: 'APX-SHL-010-M-BLK',
              name: 'Medium / Alpine Black',
              price: '265.00',
              color: 'Black',
              size: 'M',
              stock: 22,
            },
            {
              sku: 'APX-SHL-010-L-BLK',
              name: 'Large / Alpine Black',
              price: '265.00',
              color: 'Black',
              size: 'L',
              stock: 19,
            },
            {
              sku: 'APX-SHL-010-M-OLV',
              name: 'Medium / Moss Olive',
              price: '265.00',
              color: 'Olive',
              size: 'M',
              stock: 12,
            },
          ],
        },
        {
          name: 'NordicCraft Walnut Desk Shelf',
          slug: 'nordiccraft-walnut-desk-shelf',
          sku: 'NC-DSK-004',
          shortDescription: 'Solid American walnut monitor riser with felt tray.',
          description:
            'Elevates dual monitors to ergonomic eye level while concealing cables and daily accessories beneath a powder-coated steel shelf.',
          basePrice: '145.00',
          compareAtPrice: '165.00',
          brandId: nordic.id,
          isFeatured: false,
          isTrending: true,
          salesCount: 115,
          categoryIds: [workspace.id],
          image:
            'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=900&q=80',
          variants: [
            {
              sku: 'NC-DSK-004-STD',
              name: '42-inch Standard Walnut',
              price: '145.00',
              color: 'Walnut',
              size: '42"',
              stock: 30,
            },
          ],
        },
      ];

      for (const item of seedProducts) {
        const prod = await productRepo.save(
          productRepo.create({
            name: item.name,
            slug: item.slug,
            sku: item.sku,
            shortDescription: item.shortDescription,
            description: item.description,
            basePrice: item.basePrice,
            compareAtPrice: item.compareAtPrice,
            brandId: item.brandId,
            status: ProductStatus.ACTIVE,
            isFeatured: item.isFeatured,
            isTrending: item.isTrending,
            salesCount: item.salesCount,
          }),
        );

        await AppDataSource.getRepository(ProductImage).save({
          productId: prod.id,
          url: item.image,
          altText: item.name,
          sortOrder: 0,
          isPrimary: true,
        });

        for (const catId of item.categoryIds) {
          await AppDataSource.getRepository(ProductCategory).save({
            productId: prod.id,
            categoryId: catId,
          });
        }

        for (const v of item.variants) {
          const variant = await AppDataSource.getRepository(ProductVariant).save({
            productId: prod.id,
            sku: v.sku,
            name: v.name,
            price: v.price,
            color: v.color,
            size: v.size,
            options: { color: v.color, size: v.size },
          });
          const inv = await AppDataSource.getRepository(Inventory).save({
            variantId: variant.id,
            quantityOnHand: v.stock,
            quantityReserved: 0,
            lowStockThreshold: 10,
            warehouseLocation: 'WH-US-EAST-1',
          });
          await AppDataSource.getRepository(InventoryMovement).save({
            inventoryId: inv.id,
            type: InventoryMovementType.RESTOCK,
            quantityDelta: v.stock,
            quantityAfter: v.stock,
            reason: 'Initial development seed',
          });
        }
      }
    }

    // Storefront CMS Seed (published + draft configs and static pages)
    const sfConfigRepo = AppDataSource.getRepository(StorefrontConfig);
    const sfSectionRepo = AppDataSource.getRepository(StorefrontSection);
    const sfPageRepo = AppDataSource.getRepository(StorefrontPage);

    for (const status of [StorefrontConfigStatus.PUBLISHED, StorefrontConfigStatus.DRAFT]) {
      const existingConfig = await sfConfigRepo.findOne({ where: { status } });
      if (!existingConfig) {
        const cfg = await sfConfigRepo.save(
          sfConfigRepo.create({
            status,
            version: 1,
            branding: DEFAULT_BRANDING,
            theme: DEFAULT_THEME,
            header: DEFAULT_HEADER,
            footer: DEFAULT_FOOTER,
            publishedAt: status === StorefrontConfigStatus.PUBLISHED ? new Date() : null,
          }),
        );
        await sfSectionRepo.save(
          DEFAULT_SECTIONS.map((sec) =>
            sfSectionRepo.create({
              configId: cfg.id,
              type: sec.type,
              title: sec.title,
              subtitle: sec.subtitle,
              isVisible: sec.isVisible,
              sortOrder: sec.sortOrder,
              settings: sec.settings,
            }),
          ),
        );
      }
    }

    for (const p of DEFAULT_STATIC_PAGES) {
      const exists = await sfPageRepo.findOne({ where: { slug: p.slug } });
      if (!exists) {
        await sfPageRepo.save(sfPageRepo.create(p));
      }
    }

    console.log('Seed completed successfully.');
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
