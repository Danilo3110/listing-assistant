-- CreateEnum
CREATE TYPE "Fit" AS ENUM ('TRUE_TO_SIZE', 'RUNS_SMALL', 'RUNS_LARGE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Category" ADD VALUE 'SHIRT';
ALTER TYPE "Category" ADD VALUE 'TSHIRT';
ALTER TYPE "Category" ADD VALUE 'JEANS';
ALTER TYPE "Category" ADD VALUE 'SNEAKERS';
ALTER TYPE "Category" ADD VALUE 'SHOES';
ALTER TYPE "Category" ADD VALUE 'BOOTS';
ALTER TYPE "Category" ADD VALUE 'BACKPACK';
ALTER TYPE "Category" ADD VALUE 'BAG';
ALTER TYPE "Category" ADD VALUE 'CAP';
ALTER TYPE "Category" ADD VALUE 'GLOVES';
ALTER TYPE "Category" ADD VALUE 'BELT';

-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "color" TEXT,
ADD COLUMN     "exchange" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "fit" "Fit",
ADD COLUMN     "material" TEXT,
ADD COLUMN     "model" TEXT,
ADD COLUMN     "priceFixed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "productLink" TEXT,
ADD COLUMN     "purchase" TEXT;
