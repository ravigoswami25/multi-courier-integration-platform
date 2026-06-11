import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1718000000000 implements MigrationInterface {
  name = 'InitialSchema1718000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "shipment_status_enum" AS ENUM (
        'CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY',
        'DELIVERED', 'CANCELLED', 'FAILED'
      )
    `);
    await queryRunner.query(`
      CREATE TYPE "batch_status_enum" AS ENUM (
        'PENDING', 'PROCESSING', 'COMPLETED', 'PARTIAL_FAILURE'
      )
    `);
    await queryRunner.query(`
      CREATE TYPE "batch_item_status_enum" AS ENUM (
        'PENDING', 'SUCCESS', 'FAILED'
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "order_id" character varying NOT NULL,
        "courier_partner" character varying NOT NULL,
        "courier_order_id" character varying,
        "awb_number" character varying,
        "status" "shipment_status_enum" NOT NULL DEFAULT 'CREATED',
        "request_payload" jsonb NOT NULL,
        "response_payload" jsonb,
        "last_error" jsonb,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_orders_order_id" UNIQUE ("order_id"),
        CONSTRAINT "PK_orders" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "tracking_history" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "order_id" uuid NOT NULL,
        "status" "shipment_status_enum" NOT NULL,
        "raw_payload" jsonb NOT NULL,
        "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tracking_history" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tracking_history_order" FOREIGN KEY ("order_id")
          REFERENCES "orders"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "batches" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "status" "batch_status_enum" NOT NULL DEFAULT 'PENDING',
        "total_count" integer NOT NULL,
        "success_count" integer NOT NULL DEFAULT 0,
        "failure_count" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_batches" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "batch_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "batch_id" uuid NOT NULL,
        "order_id" character varying NOT NULL,
        "internal_order_id" uuid,
        "status" "batch_item_status_enum" NOT NULL DEFAULT 'PENDING',
        "error" jsonb,
        "result" jsonb,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_batch_items" PRIMARY KEY ("id"),
        CONSTRAINT "FK_batch_items_batch" FOREIGN KEY ("batch_id")
          REFERENCES "batches"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_batch_items_order" FOREIGN KEY ("internal_order_id")
          REFERENCES "orders"("id") ON DELETE SET NULL
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "batch_items"`);
    await queryRunner.query(`DROP TABLE "batches"`);
    await queryRunner.query(`DROP TABLE "tracking_history"`);
    await queryRunner.query(`DROP TABLE "orders"`);
    await queryRunner.query(`DROP TYPE "batch_item_status_enum"`);
    await queryRunner.query(`DROP TYPE "batch_status_enum"`);
    await queryRunner.query(`DROP TYPE "shipment_status_enum"`);
  }
}
