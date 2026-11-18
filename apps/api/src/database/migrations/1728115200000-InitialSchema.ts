import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration V1: Tạo toàn bộ schema ban đầu
 * Bao gồm: tất cả bảng, enum types, indexes, constraints từ ERD
 *
 * LƯU Ý: Thứ tự tạo bảng quan trọng vì foreign key constraints
 * Phải tạo bảng cha trước bảng con
 */
export class InitialSchema1728115200000 implements MigrationInterface {
  name = 'InitialSchema1728115200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ===== ENUM TYPES =====
    await queryRunner.query(`
      CREATE TYPE "user_role_enum" AS ENUM ('CUSTOMER', 'ADMIN', 'CASHIER', 'KITCHEN', 'SHIPPER')
    `);
    await queryRunner.query(`
      CREATE TYPE "table_status_enum" AS ENUM ('AVAILABLE', 'OCCUPIED', 'RESERVED')
    `);
    await queryRunner.query(`
      CREATE TYPE "order_fulfillment_enum" AS ENUM ('DELIVERY', 'PICKUP', 'DINE_IN')
    `);
    await queryRunner.query(`
      CREATE TYPE "order_status_enum" AS ENUM ('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERING', 'COMPLETED', 'CANCELLED')
    `);
    await queryRunner.query(`
      CREATE TYPE "kitchen_status_enum" AS ENUM ('WAITING', 'COOKING', 'DONE')
    `);
    await queryRunner.query(`
      CREATE TYPE "payment_method_enum" AS ENUM ('COD', 'VIETQR')
    `);
    await queryRunner.query(`
      CREATE TYPE "payment_status_enum" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED')
    `);
    await queryRunner.query(`
      CREATE TYPE "delivery_status_enum" AS ENUM ('ASSIGNED', 'DELIVERING', 'DELIVERED', 'FAILED')
    `);
    await queryRunner.query(`
      CREATE TYPE "reservation_status_enum" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED')
    `);
    await queryRunner.query(`
      CREATE TYPE "promotion_type_enum" AS ENUM ('PERCENT', 'FIXED')
    `);
    await queryRunner.query(`
      CREATE TYPE "stock_movement_type_enum" AS ENUM ('IMPORT', 'ORDER_DEDUCT', 'ADJUST', 'WASTE')
    `);
    await queryRunner.query(`
      CREATE TYPE "point_transaction_type_enum" AS ENUM ('EARN', 'REDEEM', 'ADJUST')
    `);
    await queryRunner.query(`
      CREATE TYPE "review_status_enum" AS ENUM ('PENDING', 'VISIBLE', 'HIDDEN')
    `);

    // ===== BẢNG GỐC (không có FK) =====
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" varchar NOT NULL,
        "phone" varchar,
        "password_hash" varchar NOT NULL,
        "full_name" varchar NOT NULL,
        "role" "user_role_enum" NOT NULL DEFAULT 'CUSTOMER',
        "is_active" boolean NOT NULL DEFAULT true,
        "refresh_token_hash" varchar,
        "reset_password_token" varchar,
        "reset_password_expires" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "addresses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "label" varchar NOT NULL DEFAULT 'Nhà riêng',
        "full_address" varchar NOT NULL,
        "lat" double precision,
        "lng" double precision,
        "is_default" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_addresses" PRIMARY KEY ("id"),
        CONSTRAINT "FK_addresses_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_addresses_user_id" ON "addresses" ("user_id")`);

    await queryRunner.query(`
      CREATE TABLE "membership_tiers" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "min_points" integer NOT NULL,
        "earn_rate" numeric(5,4) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_membership_tiers" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "regions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "description" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_regions" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "slug" varchar NOT NULL,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_categories" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_categories_slug" UNIQUE ("slug")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "promotions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar NOT NULL,
        "type" "promotion_type_enum" NOT NULL,
        "value" numeric(12,0) NOT NULL,
        "min_order_value" numeric(12,0) NOT NULL DEFAULT 0,
        "max_discount" numeric(12,0),
        "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "ends_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "usage_limit" integer NOT NULL DEFAULT -1,
        "used_count" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_promotions" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_promotions_code" UNIQUE ("code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "dining_tables" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar NOT NULL,
        "capacity" integer NOT NULL,
        "status" "table_status_enum" NOT NULL DEFAULT 'AVAILABLE',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dining_tables" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_dining_tables_code" UNIQUE ("code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "ingredients" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "unit" varchar NOT NULL,
        "stock_qty" numeric(10,3) NOT NULL DEFAULT 0,
        "low_stock_threshold" numeric(10,3) NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ingredients" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_ingredients_stock_qty" CHECK ("stock_qty" >= 0)
      )
    `);

    // ===== BẢNG PHỤ THUỘC VÀO USERS =====
    await queryRunner.query(`
      CREATE TABLE "loyalty_accounts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "tier_id" uuid,
        "points_balance" integer NOT NULL DEFAULT 0,
        "lifetime_points" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_loyalty_accounts" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_loyalty_accounts_user_id" UNIQUE ("user_id"),
        CONSTRAINT "CHK_loyalty_accounts_balance" CHECK ("points_balance" >= 0),
        CONSTRAINT "FK_loyalty_accounts_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_loyalty_accounts_tier" FOREIGN KEY ("tier_id") REFERENCES "membership_tiers"("id")
      )
    `);

    // ===== BẢNG MENU =====
    await queryRunner.query(`
      CREATE TABLE "dishes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "category_id" uuid NOT NULL,
        "region_id" uuid,
        "name" varchar NOT NULL,
        "slug" varchar NOT NULL,
        "description" text,
        "price" numeric(12,0) NOT NULL,
        "spicy_level" integer NOT NULL DEFAULT 0,
        "taste_tags" varchar,
        "is_available" boolean NOT NULL DEFAULT true,
        "is_active" boolean NOT NULL DEFAULT true,
        "sold_count" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dishes" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_dishes_slug" UNIQUE ("slug"),
        CONSTRAINT "FK_dishes_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id"),
        CONSTRAINT "FK_dishes_region" FOREIGN KEY ("region_id") REFERENCES "regions"("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "dish_images" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "dish_id" uuid NOT NULL,
        "url" varchar NOT NULL,
        "is_primary" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dish_images" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dish_images_dish" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "combos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "price" numeric(12,0) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_combos" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "combo_items" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "combo_id" uuid NOT NULL,
        "dish_id" uuid NOT NULL,
        "quantity" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_combo_items" PRIMARY KEY ("id"),
        CONSTRAINT "FK_combo_items_combo" FOREIGN KEY ("combo_id") REFERENCES "combos"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_combo_items_dish" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "dish_ingredients" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "dish_id" uuid NOT NULL,
        "ingredient_id" uuid NOT NULL,
        "qty_per_dish" numeric(10,3) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dish_ingredients" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dish_ingredients_dish" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_dish_ingredients_ingredient" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id")
      )
    `);

    // ===== BẢNG GIỎ HÀNG =====
    await queryRunner.query(`
      CREATE TABLE "carts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_carts" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_carts_user_id" UNIQUE ("user_id"),
        CONSTRAINT "FK_carts_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "cart_items" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "cart_id" uuid NOT NULL,
        "dish_id" uuid,
        "combo_id" uuid,
        "quantity" integer NOT NULL DEFAULT 1,
        "note" varchar,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_cart_items" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_cart_items_dish_or_combo" CHECK (("dish_id" IS NULL) <> ("combo_id" IS NULL)),
        CONSTRAINT "FK_cart_items_cart" FOREIGN KEY ("cart_id") REFERENCES "carts"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_cart_items_dish" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id"),
        CONSTRAINT "FK_cart_items_combo" FOREIGN KEY ("combo_id") REFERENCES "combos"("id")
      )
    `);

    // ===== BẢNG ĐƠN HÀNG =====
    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_code" varchar NOT NULL,
        "customer_id" uuid,
        "table_id" uuid,
        "promotion_id" uuid,
        "fulfillment" "order_fulfillment_enum" NOT NULL,
        "status" "order_status_enum" NOT NULL DEFAULT 'PENDING',
        "subtotal" numeric(12,0) NOT NULL DEFAULT 0,
        "discount_amount" numeric(12,0) NOT NULL DEFAULT 0,
        "points_discount" numeric(12,0) NOT NULL DEFAULT 0,
        "shipping_fee" numeric(12,0) NOT NULL DEFAULT 0,
        "total" numeric(12,0) NOT NULL DEFAULT 0,
        "points_used" integer NOT NULL DEFAULT 0,
        "delivery_address" varchar,
        "delivery_lat" double precision,
        "delivery_lng" double precision,
        "distance_km" double precision,
        "note" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_orders" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_orders_code" UNIQUE ("order_code"),
        CONSTRAINT "FK_orders_customer" FOREIGN KEY ("customer_id") REFERENCES "users"("id"),
        CONSTRAINT "FK_orders_table" FOREIGN KEY ("table_id") REFERENCES "dining_tables"("id"),
        CONSTRAINT "FK_orders_promotion" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "order_items" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_id" uuid NOT NULL,
        "dish_id" uuid,
        "combo_id" uuid,
        "name_snapshot" varchar NOT NULL,
        "unit_price_snapshot" numeric(12,0) NOT NULL,
        "quantity" integer NOT NULL,
        "note" varchar,
        "kitchen_status" "kitchen_status_enum" NOT NULL DEFAULT 'WAITING',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_order_items" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_order_items_dish_or_combo" CHECK (("dish_id" IS NULL) <> ("combo_id" IS NULL)),
        CONSTRAINT "FK_order_items_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_order_items_dish" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id"),
        CONSTRAINT "FK_order_items_combo" FOREIGN KEY ("combo_id") REFERENCES "combos"("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "order_status_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_id" uuid NOT NULL,
        "status" "order_status_enum" NOT NULL,
        "changed_by" uuid,
        "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_order_status_logs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_order_status_logs_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_order_status_logs_user" FOREIGN KEY ("changed_by") REFERENCES "users"("id")
      )
    `);

    // ===== THANH TOÁN & HÓA ĐƠN =====
    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_id" uuid NOT NULL,
        "method" "payment_method_enum" NOT NULL,
        "status" "payment_status_enum" NOT NULL DEFAULT 'PENDING',
        "amount" numeric(12,0) NOT NULL,
        "transfer_ref" varchar,
        "paid_at" TIMESTAMP WITH TIME ZONE,
        "confirmed_by" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_payments_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id"),
        CONSTRAINT "FK_payments_confirmed_by" FOREIGN KEY ("confirmed_by") REFERENCES "users"("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "invoices" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_id" uuid NOT NULL,
        "invoice_no" varchar NOT NULL,
        "issued_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "pdf_url" varchar,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_invoices" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_invoices_order_id" UNIQUE ("order_id"),
        CONSTRAINT "UQ_invoices_invoice_no" UNIQUE ("invoice_no"),
        CONSTRAINT "FK_invoices_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id")
      )
    `);

    // ===== GIAO HÀNG =====
    await queryRunner.query(`
      CREATE TABLE "deliveries" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_id" uuid NOT NULL,
        "shipper_id" uuid NOT NULL,
        "status" "delivery_status_enum" NOT NULL DEFAULT 'ASSIGNED',
        "fail_reason" varchar,
        "assigned_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "delivered_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_deliveries" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_deliveries_order_id" UNIQUE ("order_id"),
        CONSTRAINT "FK_deliveries_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id"),
        CONSTRAINT "FK_deliveries_shipper" FOREIGN KEY ("shipper_id") REFERENCES "users"("id")
      )
    `);

    // ===== ĐẶT BÀN =====
    await queryRunner.query(`
      CREATE TABLE "reservations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "customer_id" uuid NOT NULL,
        "table_id" uuid,
        "reserved_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "party_size" integer NOT NULL,
        "status" "reservation_status_enum" NOT NULL DEFAULT 'PENDING',
        "note" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reservations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_reservations_customer" FOREIGN KEY ("customer_id") REFERENCES "users"("id"),
        CONSTRAINT "FK_reservations_table" FOREIGN KEY ("table_id") REFERENCES "dining_tables"("id")
      )
    `);

    // ===== TÍCH ĐIỂM =====
    await queryRunner.query(`
      CREATE TABLE "point_transactions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "account_id" uuid NOT NULL,
        "order_id" uuid,
        "type" "point_transaction_type_enum" NOT NULL,
        "points" integer NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_point_transactions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_point_transactions_account" FOREIGN KEY ("account_id") REFERENCES "loyalty_accounts"("id"),
        CONSTRAINT "FK_point_transactions_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id")
      )
    `);

    // ===== ĐÁNH GIÁ =====
    await queryRunner.query(`
      CREATE TABLE "reviews" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "dish_id" uuid,
        "order_id" uuid,
        "rating" integer NOT NULL,
        "comment" text,
        "status" "review_status_enum" NOT NULL DEFAULT 'PENDING',
        "admin_reply" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reviews" PRIMARY KEY ("id"),
        CONSTRAINT "FK_reviews_user" FOREIGN KEY ("user_id") REFERENCES "users"("id"),
        CONSTRAINT "FK_reviews_dish" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id"),
        CONSTRAINT "FK_reviews_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id")
      )
    `);

    // ===== THÔNG BÁO =====
    await queryRunner.query(`
      CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "title" varchar NOT NULL,
        "body" text NOT NULL,
        "is_read" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notifications" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    // ===== STOCK MOVEMENTS =====
    await queryRunner.query(`
      CREATE TABLE "stock_movements" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "ingredient_id" uuid NOT NULL,
        "type" "stock_movement_type_enum" NOT NULL,
        "qty_change" numeric(10,3) NOT NULL,
        "order_id" uuid,
        "created_by" uuid NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_stock_movements" PRIMARY KEY ("id"),
        CONSTRAINT "FK_stock_movements_ingredient" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id"),
        CONSTRAINT "FK_stock_movements_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id"),
        CONSTRAINT "FK_stock_movements_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id")
      )
    `);

    // ===== INDEXES (theo ghi chú ERD) =====
    await queryRunner.query(`CREATE INDEX "IDX_orders_customer_created" ON "orders" ("customer_id", "created_at")`);
    await queryRunner.query(`CREATE INDEX "IDX_orders_status" ON "orders" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_order_items_order_id" ON "order_items" ("order_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_dishes_category_id" ON "dishes" ("category_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_dishes_region_id" ON "dishes" ("region_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_reservations_table_reserved" ON "reservations" ("table_id", "reserved_at")`);
    await queryRunner.query(`CREATE INDEX "IDX_reviews_dish_id" ON "reviews" ("dish_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_categories_slug" ON "categories" ("slug")`);
    await queryRunner.query(`CREATE INDEX "IDX_promotions_code" ON "promotions" ("code")`);
    await queryRunner.query(`CREATE INDEX "IDX_point_transactions_account" ON "point_transactions" ("account_id")`);

    // ===== UNIQUE CONSTRAINT PHỨC TẠP =====
    // Ngăn cộng điểm trùng: mỗi đơn chỉ được EARN 1 lần
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_point_transactions_earn_per_order"
      ON "point_transactions" ("account_id", "order_id")
      WHERE "type" = 'EARN'
    `);

    // Mỗi khách chỉ 1 đánh giá cho mỗi cặp (order, dish)
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_reviews_user_order_dish"
      ON "reviews" ("user_id", "order_id", "dish_id")
      WHERE "order_id" IS NOT NULL AND "dish_id" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop theo thứ tự ngược lại để tránh FK violation
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_movements"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notifications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reviews"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "point_transactions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "loyalty_accounts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reservations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "deliveries"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "invoices"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "order_status_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "order_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "orders"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "cart_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "carts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dish_ingredients"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "combo_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "combos"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dish_images"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dishes"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "categories"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "regions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ingredients"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dining_tables"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "promotions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "addresses"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "membership_tiers"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);

    // Drop enum types
    await queryRunner.query(`DROP TYPE IF EXISTS "review_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "point_transaction_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "stock_movement_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "promotion_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "reservation_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "delivery_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "payment_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "payment_method_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "kitchen_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "order_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "order_fulfillment_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "table_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "user_role_enum"`);
  }
}
