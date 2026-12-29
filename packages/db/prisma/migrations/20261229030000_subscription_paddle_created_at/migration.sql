-- AlterTable: rows from before this column take the time the row was written.
ALTER TABLE "subscription" ADD COLUMN "paddleCreatedAt" TIMESTAMP(3);
UPDATE "subscription" SET "paddleCreatedAt" = "createdAt";
ALTER TABLE "subscription" ALTER COLUMN "paddleCreatedAt" SET NOT NULL;
