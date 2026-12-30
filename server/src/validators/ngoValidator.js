
import { z } from "zod";
import { isSupportedCurrency } from "../utils/currency.js";

export const updateNGOProfileSchema = z.object({
  organizationName: z.string().trim().min(2).max(150),
  legalName: z.string().trim().max(150).optional().nullable(),
  registrationNumber: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  mission: z.string().trim().max(2000).optional().nullable(),
  vision: z.string().trim().max(2000).optional().nullable(),
  website: z.string().trim().url().optional().or(z.literal("")).nullable(),
  phone: z.string().trim().max(25).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().min(2).max(100),
  // Worldwide NGOs: ISO country + the currency the NGO is paid in
  countryCode: z.string().trim().length(2).regex(/^[A-Za-z]{2}$/).optional(),
  payoutCurrency: z.string().trim().length(3).refine(isSupportedCurrency, "Unsupported currency").optional(),
  registrationAuthority: z.string().trim().max(150).optional().nullable(),
  // India-only credentials (only accepted when countryCode is IN)
  darpanId: z.string().trim().max(40).regex(/^[A-Za-z]{2}\/\d{4}\/\d{5,8}$/, "NGO Darpan ID looks like MH/2019/0123456").optional().or(z.literal("")).nullable(),
  has12A: z.boolean().optional(),
  has80G: z.boolean().optional(),
  csr1Number: z.string().trim().max(40).regex(/^CSR\d{8}$/i, "CSR-1 registration number looks like CSR00012345").optional().or(z.literal("")).nullable(),
  establishedYear: z.number().int().min(1800).max(new Date().getFullYear()).optional().nullable(),
  minimumDonation: z.number().positive().max(10000000).optional().nullable(),
  logoUrl: z
  .string()
  .trim()
  .refine((v) => v === "" || /^\/images\//.test(v) || /^https?:\/\//.test(v), "Must be an https URL or an /images/ path")
  .optional()
  .nullable(),
  galleryUrls: z.array(z.string().trim().url()).max(10).optional(),
}).superRefine((d, ctx) => {
  const india = (d.countryCode ?? "IN").toUpperCase() === "IN";
  if (!india) {
    for (const key of ["darpanId", "csr1Number"]) {
      if (d[key]) ctx.addIssue({ code: "custom", path: [key], message: "This credential applies to Indian NGOs only." });
    }
    for (const key of ["has12A", "has80G"]) {
      if (d[key]) ctx.addIssue({ code: "custom", path: [key], message: "This credential applies to Indian NGOs only." });
    }
  }
});

export const updateNGOCausesSchema = z.object({
  causeIds: z
    .array(z.string().uuid())
    .max(50)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Duplicate causes are not allowed.",
    }),
});


const initiativeDateSchema = z.string().date().nullable().optional();

const initiativeFields = {
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(5000),
  causeId: z.string().uuid(),
  targetAmount: z.number().positive().max(100000000).nullable().optional(),
  startDate: initiativeDateSchema,
  endDate: initiativeDateSchema,
  status: z.enum(["DRAFT", "ACTIVE", "COMPLETED", "CANCELLED"]).optional(),
};

export const createNGOInitiativeSchema = z.object(initiativeFields).refine(
  (data) =>
    !data.startDate ||
    !data.endDate ||
    data.endDate >= data.startDate,
  {
    message: "End date cannot be earlier than start date.",
    path: ["endDate"],
  }
);

export const updateNGOInitiativeSchema = z
  .object(initiativeFields)
  .partial()
  .refine(
    (data) =>
      !data.startDate ||
      !data.endDate ||
      data.endDate >= data.startDate,
    {
      message: "End date cannot be earlier than start date.",
      path: ["endDate"],
    }
  );
