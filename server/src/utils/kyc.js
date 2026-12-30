// Which verification documents an NGO must have approved, by country.
// PAN is an Indian tax ID, so it is only required for Indian NGOs; everyone else
// proves registration and a bank account. Tax-exemption proofs are optional extras.
export const CORE_DOCUMENT_TYPES = ["REGISTRATION_CERTIFICATE", "BANK_PROOF"];

export const requiredDocumentTypesFor = (countryCode) =>
  String(countryCode || "IN").toUpperCase() === "IN"
    ? ["REGISTRATION_CERTIFICATE", "PAN_CARD", "BANK_PROOF"]
    : [...CORE_DOCUMENT_TYPES];

/** Optional documents: shown to admins next to the NGO's self-declared credentials. */
export const OPTIONAL_DOCUMENT_TYPES = ["TAX_CERTIFICATE", "TAX_EXEMPTION_PROOF", "CERT_12A", "CERT_80G", "CSR1_CERTIFICATE", "DARPAN_CERTIFICATE", "OTHER"];
export const INDIA_ONLY_DOCUMENT_TYPES = ["PAN_CARD", "CERT_12A", "CERT_80G", "CSR1_CERTIFICATE", "DARPAN_CERTIFICATE"];

export const ALL_DOCUMENT_TYPES = ["REGISTRATION_CERTIFICATE", "PAN_CARD", "BANK_PROOF", ...OPTIONAL_DOCUMENT_TYPES];

export const allowedDocumentTypesFor = (countryCode) =>
  String(countryCode || "IN").toUpperCase() === "IN"
    ? ALL_DOCUMENT_TYPES
    : ALL_DOCUMENT_TYPES.filter((t) => !INDIA_ONLY_DOCUMENT_TYPES.includes(t));
