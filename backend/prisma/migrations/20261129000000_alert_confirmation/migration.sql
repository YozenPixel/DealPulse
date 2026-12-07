-- AlterTable
ALTER TABLE "PriceAlert" ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "emailKey" TEXT NOT NULL DEFAULT '';

-- Existing alerts stay unconfirmed: their owners never proved the address
UPDATE "PriceAlert" SET "emailKey" = lower("email");

-- CreateIndex
CREATE INDEX "PriceAlert_emailKey_idx" ON "PriceAlert"("emailKey");
