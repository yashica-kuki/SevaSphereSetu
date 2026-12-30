-- Platform fee, NGO credentials, worldwide NGOs and multi-currency support.
-- Safe on a database that already has some of the fee columns: every ADD uses IF NOT EXISTS.

-- NGOProfile: credentials + payout details
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "razorpayAccountId" TEXT;
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "darpanId" TEXT;
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "has12A" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "has80G" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "csr1Number" TEXT;
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "establishedYear" INTEGER;
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "countryCode" VARCHAR(2) NOT NULL DEFAULT 'IN';
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "payoutCurrency" VARCHAR(3) NOT NULL DEFAULT 'INR';
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "payoutProvider" TEXT NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "NGOProfile" ADD COLUMN IF NOT EXISTS "registrationAuthority" TEXT;
CREATE INDEX IF NOT EXISTS "NGOProfile_countryCode_idx" ON "NGOProfile"("countryCode");

-- DonorProfile: country + wallet currency
ALTER TABLE "DonorProfile" ADD COLUMN IF NOT EXISTS "countryCode" VARCHAR(2) NOT NULL DEFAULT 'IN';
ALTER TABLE "DonorProfile" ADD COLUMN IF NOT EXISTS "preferredCurrency" VARCHAR(3) NOT NULL DEFAULT 'INR';

-- Donation
ALTER TABLE "Donation" ADD COLUMN IF NOT EXISTS "coverFee" BOOLEAN NOT NULL DEFAULT false;

-- DonationAllocation: fee breakdown + currency/FX snapshot
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "grossAmountPaise" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "platformFeePaise" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "feeGstPaise" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "netNgoAmountPaise" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "feeRateBps" INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "feeTaxRateBps" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "feeTaxLabel" TEXT;
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "currency" VARCHAR(3) NOT NULL DEFAULT 'INR';
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "ngoCurrency" VARCHAR(3) NOT NULL DEFAULT 'INR';
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "fxRate" DECIMAL(28,12) NOT NULL DEFAULT 1;
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "fxRateAsOf" TIMESTAMP(3);
ALTER TABLE "DonationAllocation" ADD COLUMN IF NOT EXISTS "netNgoAmountNgoMinor" BIGINT NOT NULL DEFAULT 0;

-- Existing allocations were made before any fee existed: the NGO received the full amount, in INR.
UPDATE "DonationAllocation"
SET "grossAmountPaise" = "amountPaise",
    "netNgoAmountPaise" = "amountPaise",
    "netNgoAmountNgoMinor" = "amountPaise",
    "platformFeePaise" = 0,
    "feeGstPaise" = 0,
    "feeRateBps" = 0
WHERE "grossAmountPaise" = 0;

-- Exchange-rate cache
CREATE TABLE IF NOT EXISTS "ExchangeRate" (
    "base" VARCHAR(3) NOT NULL,
    "rates" JSONB NOT NULL,
    "source" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExchangeRate_pkey" PRIMARY KEY ("base")
);
