-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('POSTED', 'RESUMED', 'PRICE', 'PAUSED', 'REMOVED', 'SOLD');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('KUPUJEMPRODAJEM', 'FACEBOOK', 'INSTAGRAM', 'OTHER');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ItemStatus" ADD VALUE 'PAUSED';
ALTER TYPE "ItemStatus" ADD VALUE 'REMOVED';

-- CreateTable
CREATE TABLE "ItemEvent" (
    "id" SERIAL NOT NULL,
    "itemId" INTEGER NOT NULL,
    "type" "EventType" NOT NULL,
    "date" DATE NOT NULL,
    "price" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItemEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Posting" (
    "id" SERIAL NOT NULL,
    "itemId" INTEGER NOT NULL,
    "platform" "Platform" NOT NULL,
    "url" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Posting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ItemEvent_itemId_date_idx" ON "ItemEvent"("itemId", "date");

-- CreateIndex
CREATE INDEX "Posting_itemId_idx" ON "Posting"("itemId");

-- AddForeignKey
ALTER TABLE "ItemEvent" ADD CONSTRAINT "ItemEvent_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Posting" ADD CONSTRAINT "Posting_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Items already on the market get the events their status implies, dated by the last change.
INSERT INTO "ItemEvent" ("itemId", "type", "date", "price")
SELECT i."id", 'POSTED', i."updatedAt"::date, l."price"
FROM "Item" i LEFT JOIN "Listing" l ON l."itemId" = i."id"
WHERE i."status" = 'POSTED';

INSERT INTO "ItemEvent" ("itemId", "type", "date", "price")
SELECT "id", 'SOLD', COALESCE("soldAt", "updatedAt")::date, "soldPrice"
FROM "Item"
WHERE "status" = 'SOLD';
