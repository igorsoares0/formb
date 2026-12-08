-- CreateEnum
CREATE TYPE "Moderation" AS ENUM ('NONE', 'FLAGGED', 'BLOCKED');

-- AlterTable
ALTER TABLE "form" ADD COLUMN     "moderatedAt" TIMESTAMP(3),
ADD COLUMN     "moderation" "Moderation" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "moderationReasons" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "form_moderation_idx" ON "form"("moderation");
