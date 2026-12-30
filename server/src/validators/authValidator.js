
import { z } from "zod";
import { isSupportedCurrency } from "../utils/currency.js";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(72),
  role: z.enum(["DONOR", "NGO"]).optional().default("DONOR"),
  phone: z.string().trim().max(20).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  organizationName: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(2000).optional(),
  referralCode: z.string().trim().max(30).optional(),
  // Worldwide sign-up: ISO 3166-1 alpha-2 country. Donors may pick a wallet currency; NGOs are paid in their country's currency
  // unless they choose another supported one.
  countryCode: z.string().trim().length(2).regex(/^[A-Za-z]{2}$/).optional(),
  registrationAuthority: z.string().trim().max(150).optional(),
  currency: z.string().trim().length(3).refine(isSupportedCurrency, "Unsupported currency").optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(72),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(8).max(72),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(10).max(2000),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(255),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10).max(2000),
  newPassword: z.string().min(8).max(72),
});
