CREATE TABLE "AlertSignupQuota" (
    "windowStart" TIMESTAMP(3) NOT NULL,
    "bucket" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    CONSTRAINT "AlertSignupQuota_pkey" PRIMARY KEY ("windowStart", "bucket")
);