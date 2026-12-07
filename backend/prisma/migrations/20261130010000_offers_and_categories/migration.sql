-- Prices now belong to the offer of one merchant. Existing prices move to a
-- "default" offer of their product, so no history is lost.

-- The category was derived from the SKU: store that value
ALTER TABLE "Product" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'General';

UPDATE "Product"
SET "category" = upper(left(btrim(split_part("sku", '-', 1)), 1))
              || lower(substr(btrim(split_part("sku", '-', 1)), 2))
WHERE btrim(split_part("sku", '-', 1)) <> '';

-- CreateTable
CREATE TABLE "Offer" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "merchant" TEXT NOT NULL DEFAULT 'default',
    "url" TEXT,
    "priceSelector" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'EUR',

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Offer_productId_merchant_key" ON "Offer"("productId", "merchant");

INSERT INTO "Offer" ("productId")
SELECT DISTINCT "productId" FROM "PriceHistory";

ALTER TABLE "PriceHistory" ADD COLUMN     "offerId" INTEGER;

UPDATE "PriceHistory" AS price
SET "offerId" = offer."id"
FROM "Offer" AS offer
WHERE offer."productId" = price."productId";

ALTER TABLE "PriceHistory" ALTER COLUMN "offerId" SET NOT NULL;

-- DropForeignKey
ALTER TABLE "PriceHistory" DROP CONSTRAINT "PriceHistory_productId_fkey";

-- DropIndex
DROP INDEX "PriceHistory_date_idx";

-- DropIndex
DROP INDEX "PriceHistory_productId_date_idx";

-- DropIndex
DROP INDEX "PriceHistory_productId_idx";

ALTER TABLE "PriceHistory" DROP COLUMN "productId";

-- CreateIndex
CREATE INDEX "PriceHistory_offerId_date_idx" ON "PriceHistory"("offerId", "date");

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceHistory" ADD CONSTRAINT "PriceHistory_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
