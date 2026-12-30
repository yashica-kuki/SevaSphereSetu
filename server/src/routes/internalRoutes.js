import crypto from "crypto";
import express from "express";
import asyncHandler from "../utils/asyncHandler.js";
import { processDueSchedules } from "../services/scheduleService.js";

const router = express.Router();

const safeEquals = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const extractSecret = (req) => {
  const header = req.get("x-cron-secret");
  if (header) return header.trim();
  const auth = req.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
};

/**
 * Trigger due recurring donations from an external scheduler (cron-job.org / Upstash QStash).
 * Protected by `x-cron-secret` (or `Authorization: Bearer <CRON_SECRET>`).
 */
router.post(
  "/run-schedules",
  asyncHandler(async (req, res) => {
    const expected = process.env.CRON_SECRET;
    if (!expected) {
      return res.status(503).json({
        success: false,
        message: "CRON_SECRET is not configured on the server.",
      });
    }

    const provided = extractSecret(req);
    if (!provided || !safeEquals(provided, expected)) {
      return res.status(401).json({
        success: false,
        message: "Invalid or missing cron secret.",
      });
    }

    const rawLimit = Number(req.body?.limit ?? req.query?.limit ?? 10);
    const limit = Number.isInteger(rawLimit)
      ? Math.min(50, Math.max(1, rawLimit))
      : 10;

    const results = await processDueSchedules(limit);
    res.json({
      success: true,
      data: {
        processed: results.length,
        results,
      },
    });
  })
);

export default router;
