import { MigrationInterface, QueryRunner } from 'typeorm';

export class StorefrontCms1700000001000 implements MigrationInterface {
  name = 'StorefrontCms1700000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "storefront_config_status_enum" AS ENUM ('draft', 'published')`,
    );
    await queryRunner.query(
      `CREATE TYPE "storefront_section_type_enum" AS ENUM ('hero', 'banner', 'promotional', 'categories', 'product_display')`,
    );

    await queryRunner.query(`
      CREATE TABLE "storefront_configs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "status" "storefront_config_status_enum" NOT NULL,
        "version" int NOT NULL DEFAULT 1,
        "branding" jsonb NOT NULL,
        "theme" jsonb NOT NULL,
        "header" jsonb NOT NULL,
        "footer" jsonb NOT NULL,
        "published_at" TIMESTAMPTZ,
        "updated_by_user_id" uuid,
        CONSTRAINT "PK_storefront_configs_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_storefront_configs_status" ON "storefront_configs" ("status");

      CREATE TABLE "storefront_sections" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "config_id" uuid NOT NULL REFERENCES "storefront_configs"("id") ON DELETE CASCADE,
        "type" "storefront_section_type_enum" NOT NULL,
        "title" varchar(200) NOT NULL,
        "subtitle" varchar(500),
        "is_visible" boolean NOT NULL DEFAULT true,
        "sort_order" int NOT NULL DEFAULT 0,
        "settings" jsonb NOT NULL DEFAULT '{}',
        CONSTRAINT "PK_storefront_sections_id" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_storefront_sections_config" ON "storefront_sections" ("config_id");

      CREATE TABLE "storefront_pages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "slug" varchar(140) NOT NULL,
        "title" varchar(200) NOT NULL,
        "content" text NOT NULL,
        "page_type" varchar(40) NOT NULL DEFAULT 'standard',
        "meta_title" varchar(160),
        "meta_description" varchar(320),
        "is_published" boolean NOT NULL DEFAULT true,
        "show_in_footer" boolean NOT NULL DEFAULT true,
        "updated_by_user_id" uuid,
        CONSTRAINT "PK_storefront_pages_id" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "IDX_storefront_pages_slug" ON "storefront_pages" ("slug");
    `);

    await queryRunner.query(`
      INSERT INTO "permissions" ("code", "resource", "action", "description")
      VALUES
        ('storefront:read', 'storefront', 'read', 'Read storefront CMS draft and pages'),
        ('storefront:write', 'storefront', 'write', 'Edit and publish storefront CMS configurations')
      ON CONFLICT ("code") DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "storefront_pages" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "storefront_sections" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "storefront_configs" CASCADE`);
    await queryRunner.query(`DROP TYPE IF EXISTS "storefront_section_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "storefront_config_status_enum"`);
  }
}
