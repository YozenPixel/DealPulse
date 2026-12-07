-- AlterTable
ALTER TABLE "Offer"
ADD COLUMN "inStock" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "lastCheckedAt" TIMESTAMP(3),
ADD COLUMN "lastCheckError" TEXT;

-- CreateIndex
CREATE INDEX "Offer_lastCheckedAt_idx" ON "Offer"("lastCheckedAt");
