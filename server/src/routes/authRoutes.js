
import express from "express";
import {
  register,
  login,
  getMe,
  logout,
  changePassword,
  sendEmailVerification,
  verifyEmail,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";
import {
  authLoginLimiter,
  authSignupLimiter,
  passwordResetLimiter,
} from "../middleware/rateLimiters.js";
import {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../validators/authValidator.js";

const router = express.Router();

router.post("/register", authSignupLimiter, validate(registerSchema), register);
router.post("/signup", authSignupLimiter, validate(registerSchema), register);
router.post("/login", authLoginLimiter, validate(loginSchema), login);
router.get("/me", protect, getMe);
router.post("/logout", logout);
router.post("/password", protect, validate(changePasswordSchema), changePassword);
router.post("/send-verification", protect, sendEmailVerification);
router.post("/verify-email", validate(verifyEmailSchema), verifyEmail);
router.post("/forgot-password", passwordResetLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post("/reset-password", passwordResetLimiter, validate(resetPasswordSchema), resetPassword);

export default router;
