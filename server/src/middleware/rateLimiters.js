import { rateLimit } from "express-rate-limit";

const shouldSkip = () =>
  process.env.NODE_ENV === "test" && process.env.RATE_LIMIT_ENABLED !== "true";

const createLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

export const authLoginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many login attempts. Please wait 15 minutes and try again.",
});

export const authSignupLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: "Too many signup attempts from this IP. Please try again later.",
});

export const passwordResetLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many password reset requests. Please try again in 15 minutes.",
});

export const agentLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many SevaKarma agent requests. Please slow down and try again shortly.",
});
