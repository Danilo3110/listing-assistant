-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "brand" TEXT,
ADD COLUMN     "defects" TEXT,
ADD COLUMN     "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "minPrice" INTEGER,
ADD COLUMN     "priceEstimate" INTEGER;

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "kpCategory" TEXT,
ADD COLUMN     "ownerEdited" BOOLEAN NOT NULL DEFAULT false;
