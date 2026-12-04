/*
  Warnings:

  - Added the required column `lastEventAt` to the `subscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `priceId` to the `subscription` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "form" ADD COLUMN     "showBadge" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "subscription" ADD COLUMN     "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastEventAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "priceId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "workspace" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "notificationEmail" TEXT;

-- CreateTable
CREATE TABLE "paddle_event" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "paddle_event_pkey" PRIMARY KEY ("id")
);
