-- AlterTable: files from before this column were counted as stored.
ALTER TABLE "file" ADD COLUMN "blockId" TEXT,
ADD COLUMN "storedAt" TIMESTAMP(3);
UPDATE "file" SET "storedAt" = "createdAt";

-- CreateIndex
CREATE INDEX "file_storedAt_createdAt_idx" ON "file"("storedAt", "createdAt");
