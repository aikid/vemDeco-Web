-- White Label multi-tenant foundation. This migration is additive and preserves existing data.
CREATE TYPE "TenantRole" AS ENUM ('MEMBER', 'MANAGER', 'ADMIN');

CREATE TABLE "tenants" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "white_label_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tenant_brandings" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "application_name" VARCHAR(120),
    "short_name" VARCHAR(40),
    "logo_url" VARCHAR(1000),
    "logo_dark_url" VARCHAR(1000),
    "favicon_url" VARCHAR(1000),
    "primary_color" VARCHAR(20),
    "secondary_color" VARCHAR(20),
    "accent_color" VARCHAR(20),
    "background_color" VARCHAR(20),
    "surface_color" VARCHAR(20),
    "text_color" VARCHAR(20),
    "sidebar_background_color" VARCHAR(20),
    "sidebar_text_color" VARCHAR(20),
    "login_background_url" VARCHAR(1000),
    "support_email" VARCHAR(254),
    "support_phone" VARCHAR(30),
    "website_url" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "tenant_brandings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tenant_users" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "TenantRole" NOT NULL DEFAULT 'MEMBER',
    "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "tenant_users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "modules" (
    "id" UUID NOT NULL,
    "key" VARCHAR(60) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(300),
    "icon" VARCHAR(60),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "modules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tenant_modules" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "module_id" UUID NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "configuration" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "tenant_modules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tenant_products" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "listing_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "tenant_products_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tenant_product_users" (
    "id" UUID NOT NULL,
    "tenant_product_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "tenant_product_users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "tenant_id" UUID,
    "action" VARCHAR(100) NOT NULL,
    "resource" VARCHAR(100) NOT NULL,
    "resource_id" VARCHAR(120),
    "previous_value" JSONB,
    "new_value" JSONB,
    "ip_address" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");
CREATE INDEX "tenants_is_active_is_default_idx" ON "tenants"("is_active", "is_default");
CREATE UNIQUE INDEX "tenant_brandings_tenant_id_key" ON "tenant_brandings"("tenant_id");
CREATE UNIQUE INDEX "tenant_users_tenant_id_user_id_key" ON "tenant_users"("tenant_id", "user_id");
CREATE INDEX "tenant_users_user_id_is_active_is_default_idx" ON "tenant_users"("user_id", "is_active", "is_default");
CREATE UNIQUE INDEX "modules_key_key" ON "modules"("key");
CREATE UNIQUE INDEX "tenant_modules_tenant_id_module_id_key" ON "tenant_modules"("tenant_id", "module_id");
CREATE INDEX "tenant_modules_tenant_id_is_enabled_idx" ON "tenant_modules"("tenant_id", "is_enabled");
CREATE UNIQUE INDEX "tenant_products_tenant_id_listing_id_key" ON "tenant_products"("tenant_id", "listing_id");
CREATE INDEX "tenant_products_listing_id_is_active_idx" ON "tenant_products"("listing_id", "is_active");
CREATE UNIQUE INDEX "tenant_product_users_tenant_product_id_user_id_key" ON "tenant_product_users"("tenant_product_id", "user_id");
CREATE INDEX "tenant_product_users_user_id_is_active_idx" ON "tenant_product_users"("user_id", "is_active");
CREATE INDEX "audit_logs_tenant_id_created_at_idx" ON "audit_logs"("tenant_id", "created_at" DESC);
CREATE INDEX "audit_logs_user_id_created_at_idx" ON "audit_logs"("user_id", "created_at" DESC);

ALTER TABLE "listings" ADD COLUMN "tenant_id" UUID;
ALTER TABLE "listing_interests" ADD COLUMN "tenant_id" UUID;
ALTER TABLE "checkout_orders" ADD COLUMN "tenant_id" UUID;

-- The original platform is represented by one stable default tenant.
INSERT INTO "tenants" ("id", "name", "slug", "description", "is_active", "is_default", "white_label_enabled", "updated_at")
VALUES ('00000000-0000-4000-8000-000000000001', 'vemDeco', 'vemdeco', 'Contexto original da plataforma', true, true, false, CURRENT_TIMESTAMP);

INSERT INTO "modules" ("id", "key", "name", "description", "icon", "is_active", "updated_at") VALUES
('00000000-0000-4000-8000-000000001001', 'dashboard', 'Painel', 'Visão geral da conta', 'dashboard', true, CURRENT_TIMESTAMP),
('00000000-0000-4000-8000-000000001002', 'listings', 'Anúncios', 'Cadastro e gestão de imóveis, serviços e produtos', 'listings', true, CURRENT_TIMESTAMP),
('00000000-0000-4000-8000-000000001003', 'interests', 'Interesses', 'Contatos e interesses recebidos', 'interests', true, CURRENT_TIMESTAMP),
('00000000-0000-4000-8000-000000001004', 'orders', 'Pedidos', 'Compras e pagamentos', 'orders', true, CURRENT_TIMESTAMP);

INSERT INTO "tenant_modules" ("id", "tenant_id", "module_id", "is_enabled", "updated_at")
SELECT gen_random_uuid(), '00000000-0000-4000-8000-000000000001', "id", true, CURRENT_TIMESTAMP FROM "modules";

INSERT INTO "tenant_users" ("id", "tenant_id", "user_id", "role", "permissions", "is_active", "is_default", "updated_at")
SELECT gen_random_uuid(), '00000000-0000-4000-8000-000000000001', "id",
       CASE WHEN "role" = 'ADMIN' THEN 'ADMIN'::"TenantRole" WHEN "role" = 'MODERATOR' THEN 'MANAGER'::"TenantRole" ELSE 'MEMBER'::"TenantRole" END,
       ARRAY[]::TEXT[], true, true, CURRENT_TIMESTAMP
FROM "users";

UPDATE "listings" SET "tenant_id" = '00000000-0000-4000-8000-000000000001' WHERE "tenant_id" IS NULL;
UPDATE "listing_interests" i SET "tenant_id" = l."tenant_id" FROM "listings" l WHERE i."listing_id" = l."id" AND i."tenant_id" IS NULL;
UPDATE "checkout_orders" o SET "tenant_id" = l."tenant_id" FROM "listings" l WHERE o."listing_id" = l."id" AND o."tenant_id" IS NULL;

ALTER TABLE "listings" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "listing_interests" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "checkout_orders" ALTER COLUMN "tenant_id" SET NOT NULL;

CREATE INDEX "listings_tenant_id_status_updated_at_idx" ON "listings"("tenant_id", "status", "updated_at" DESC);
CREATE INDEX "listing_interests_tenant_id_status_created_at_idx" ON "listing_interests"("tenant_id", "status", "created_at" DESC);
CREATE INDEX "checkout_orders_tenant_id_status_created_at_idx" ON "checkout_orders"("tenant_id", "status", "created_at" DESC);

INSERT INTO "tenant_products" ("id", "tenant_id", "listing_id", "is_active", "updated_at")
SELECT gen_random_uuid(), "tenant_id", "id", true, CURRENT_TIMESTAMP FROM "listings" WHERE "kind" = 'PRODUCT';

ALTER TABLE "tenant_brandings" ADD CONSTRAINT "tenant_brandings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_users" ADD CONSTRAINT "tenant_users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_users" ADD CONSTRAINT "tenant_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_modules" ADD CONSTRAINT "tenant_modules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_modules" ADD CONSTRAINT "tenant_modules_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_products" ADD CONSTRAINT "tenant_products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_products" ADD CONSTRAINT "tenant_products_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_product_users" ADD CONSTRAINT "tenant_product_users_tenant_product_id_fkey" FOREIGN KEY ("tenant_product_id") REFERENCES "tenant_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_product_users" ADD CONSTRAINT "tenant_product_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "listings" ADD CONSTRAINT "listings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "listing_interests" ADD CONSTRAINT "listing_interests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "checkout_orders" ADD CONSTRAINT "checkout_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
