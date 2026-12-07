-- The same reading may be stored several times: keep the last one received,
-- which holds any correction and is the one the application used to show
DELETE FROM "PriceHistory" AS older
USING "PriceHistory" AS newer
WHERE older."offerId" = newer."offerId"
  AND older."date" = newer."date"
  AND older."id" < newer."id";

-- DropIndex
DROP INDEX "PriceHistory_offerId_date_idx";

-- CreateIndex
CREATE UNIQUE INDEX "PriceHistory_offerId_date_key" ON "PriceHistory"("offerId", "date");
