-- CreateTable
CREATE TABLE "StagedUpload" (
    "pathname" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StagedUpload_pkey" PRIMARY KEY ("pathname")
);

-- CreateTable
CREATE TABLE "BlobUsage" (
    "month" TEXT NOT NULL,
    "operations" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BlobUsage_pkey" PRIMARY KEY ("month")
);

-- CreateIndex
CREATE INDEX "StagedUpload_createdAt_idx" ON "StagedUpload"("createdAt");
