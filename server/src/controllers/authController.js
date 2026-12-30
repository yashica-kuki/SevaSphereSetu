
import jwt from "jsonwebtoken";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";
import { hashPassword, comparePassword } from "../utils/password.js";
import { generateToken } from "../utils/jwt.js";
import asyncHandler from "../utils/asyncHandler.js";
import { defaultCurrencyForCountry, countryName } from "../utils/currency.js";
import { sendVerificationEmail, sendPasswordResetEmail } from "../services/emailService.js";

// COOKIE_SECURE=false lets Docker/LAN setups served over plain http keep their login cookie.
const cookieSecure = () =>
  process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production";

const cookieOptions = () => ({
  httpOnly: true,
  secure: cookieSecure(),
  sameSite: "lax",
  path: "/",
  maxAge: 24 * 60 * 60 * 1000,
});


const safeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  emailVerified: Boolean(user.emailVerified),

  donorProfile: user.donorProfile
    ? {
      ...user.donorProfile,
      walletAccount: user.donorProfile.walletAccount
        ? {
          ...user.donorProfile.walletAccount,
          balancePaise: user.donorProfile.walletAccount.balancePaise?.toString(),
        }
        : undefined,
    }
    : undefined,

  ngoProfile: user.ngoProfile
    ? {
      ...user.ngoProfile,
      minimumDonationPaise:
        user.ngoProfile.minimumDonationPaise?.toString() ?? null,
    }
    : undefined,
});


export const register = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password,
    role,
    phone,
    city,
    state,
    organizationName,
    description,
    referralCode,
    countryCode: rawCountryCode,
    currency: rawCurrency,
    registrationAuthority,
  } = req.body;

  const countryCode = (rawCountryCode || "IN").toUpperCase();
  const currency = (rawCurrency || defaultCurrencyForCountry(countryCode)).toUpperCase();

  const normalizedEmail = email.toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: "An account with this email already exists",
    });
  }

  // Public registration never creates ADMIN accounts.
  if (!["DONOR", "NGO"].includes(role)) {
    return res.status(400).json({
      success: false,
      message: "Invalid registration role",
    });
  }

  if (role === "NGO" && !organizationName) {
    return res.status(400).json({
      success: false,
      message: "Organization name is required for NGO registration",
    });
  }

  const hashedPassword = await hashPassword(password);

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name,
        email: normalizedEmail,
        password: hashedPassword,
        role,
      },
    });

    if (role === "DONOR") {
      await tx.donorProfile.create({
        data: {
          userId: createdUser.id,
          phone,
          city,
          state,
          countryCode,
          country: countryName(countryCode),
          preferredCurrency: currency,
          // Only accept a referral code that belongs to a real donor.
          referredByCode: referralCode
            ? (await tx.donorProfile.findUnique({ where: { referralCode: referralCode.toUpperCase() }, select: { referralCode: true } }))?.referralCode ?? null
            : null,
        },
      });

      await tx.walletAccount.create({
        data: {
          donorId: (
            await tx.donorProfile.findUnique({
              where: { userId: createdUser.id },
              select: { id: true },
            })
          ).id,
          currency,
        },
      });
    }

    if (role === "NGO") {
      await tx.nGOProfile.create({
        data: {
          userId: createdUser.id,
          organizationName,
          description,
          phone,
          city,
          state,
          countryCode,
          country: countryName(countryCode),
          payoutCurrency: currency,
          // Only meaningful outside India (Indian NGOs give DARPAN / 12A / 80G details on their profile).
          registrationAuthority: countryCode !== "IN" ? registrationAuthority || null : null,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: createdUser.id,
        action: "USER_REGISTERED",
        entity: "User",
        entityId: createdUser.id,
        metadata: { role },
      },
    });

    return tx.user.findUnique({
      where: { id: createdUser.id },
      include: {
        donorProfile: true,
        ngoProfile: true,
      },
    });
  });

  const token = generateToken(user);

  res.cookie(
    process.env.JWT_COOKIE_NAME || "sevakarma_token",
    token,
    cookieOptions()
  );

  return res.status(201).json({
    success: true,
    message: "Registration successful",
    user: safeUser(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      donorProfile: true,
      ngoProfile: true,
    },
  });

  // Keep the response generic to avoid revealing registered emails.
  if (!user || !(await comparePassword(password, user.password))) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  if (!user.isActive) {
    return res.status(403).json({
      success: false,
      message: "Your account is inactive. Contact support.",
    });
  }

  const token = generateToken(user);

  res.cookie(
    process.env.JWT_COOKIE_NAME || "sevakarma_token",
    token,
    cookieOptions()
  );

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "USER_LOGIN",
      entity: "User",
      entityId: user.id,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    },
  });

  return res.json({
    success: true,
    message: "Login successful",
    user: safeUser(user),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: {
      donorProfile: true,
      ngoProfile: true,
    },
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found",
    });
  }

  return res.json({
    success: true,
    user: safeUser(user),
  });
});

export const logout = asyncHandler(async (req, res) => {
  const cookieName = process.env.JWT_COOKIE_NAME || "sevakarma_token";

  res.clearCookie(cookieName, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
  });

  return res.json({
    success: true,
    message: "Logged out successfully",
  });
});

// POST /api/auth/password — change own password
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!(await comparePassword(currentPassword, user.password))) {
    return res.status(400).json({ success: false, message: "Current password is incorrect" });
  }
  await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(newPassword) } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "PASSWORD_CHANGED", entity: "User", entityId: user.id, ipAddress: req.ip } });
  res.json({ success: true, message: "Password updated" });
});

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured");
  return secret;
};

const clientBaseUrl = () => (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");

// POST /api/auth/send-verification — send email verification link to current user
export const sendEmailVerification = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) return res.status(404).json({ success: false, message: "User not found" });
  if (user.emailVerified) {
    return res.json({ success: true, message: "Email address is already verified." });
  }
  const token = jwt.sign(
    { sub: user.id, email: user.email, purpose: "EMAIL_VERIFY" },
    getJwtSecret(),
    { expiresIn: "24h" }
  );
  const verifyUrl = `${clientBaseUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  await sendVerificationEmail({ to: user.email, name: user.name, verifyUrl });
  res.json({ success: true, message: "Verification email sent." });
});

// POST /api/auth/verify-email — verify email token
export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(400).json({ success: false, message: "Invalid or expired verification link." });
  }
  if (payload?.purpose !== "EMAIL_VERIFY" || !payload?.sub) {
    return res.status(400).json({ success: false, message: "Invalid verification token." });
  }
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || user.email !== payload.email) {
    return res.status(400).json({ success: false, message: "Invalid verification token." });
  }
  if (!user.emailVerified) {
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    await prisma.auditLog.create({ data: { actorId: user.id, action: "EMAIL_VERIFIED", entity: "User", entityId: user.id, ipAddress: req.ip } });
  }
  res.json({ success: true, message: "Email address verified successfully." });
});

// POST /api/auth/forgot-password — always responds 200 to prevent account enumeration
export const forgotPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const genericMessage = "If an account exists for that email, a password reset link has been sent.";
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    return res.json({ success: true, message: genericMessage });
  }
  // Signing with the user's current password hash makes the token strictly single-use.
  const token = jwt.sign(
    { sub: user.id, purpose: "PASSWORD_RESET" },
    `${getJwtSecret()}:${user.password}`,
    { expiresIn: "30m" }
  );
  const resetUrl = `${clientBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "PASSWORD_RESET_REQUESTED", entity: "User", entityId: user.id, ipAddress: req.ip } });
  res.json({ success: true, message: genericMessage });
});

// POST /api/auth/reset-password — validate single-use reset token and update password
export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const decoded = jwt.decode(token);
  if (!decoded || decoded.purpose !== "PASSWORD_RESET" || !decoded.sub) {
    return res.status(400).json({ success: false, message: "Invalid or expired password reset link." });
  }
  const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
  if (!user || !user.isActive) {
    return res.status(400).json({ success: false, message: "Invalid or expired password reset link." });
  }
  try {
    jwt.verify(token, `${getJwtSecret()}:${user.password}`);
  } catch {
    return res.status(400).json({ success: false, message: "Invalid or expired password reset link." });
  }
  await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(newPassword) } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "PASSWORD_RESET_COMPLETED", entity: "User", entityId: user.id, ipAddress: req.ip } });
  res.json({ success: true, message: "Password has been reset successfully. You can now log in." });
});
