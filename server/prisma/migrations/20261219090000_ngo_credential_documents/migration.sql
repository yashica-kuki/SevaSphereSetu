-- New verification document types (tax-exemption proofs and Indian credential certificates).
-- Kept in their own migration: new enum values cannot be used in the transaction that adds them.
ALTER TYPE "DocumentType" ADD VALUE IF NOT EXISTS 'TAX_EXEMPTION_PROOF';
ALTER TYPE "DocumentType" ADD VALUE IF NOT EXISTS 'CERT_12A';
ALTER TYPE "DocumentType" ADD VALUE IF NOT EXISTS 'CERT_80G';
ALTER TYPE "DocumentType" ADD VALUE IF NOT EXISTS 'CSR1_CERTIFICATE';
ALTER TYPE "DocumentType" ADD VALUE IF NOT EXISTS 'DARPAN_CERTIFICATE';
