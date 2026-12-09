import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { analyticsControllers } from "./analytics.controllers";
import { analyticsValidations } from "./analytics.validations";

const router: Router = express.Router();

// Public heartbeat endpoint for storefront active visitor tracking
router.post(
  "/heartbeat",
  validateRequest(analyticsValidations.heartbeatSchema),
  analyticsControllers.recordHeartbeat,
);

// Admin visitor analytics (live + hourly/weekly/monthly/yearly)
router.get(
  "/visitors",
  auth("super_admin", "admin", "moderator"),
  validateRequest(analyticsValidations.getVisitorAnalyticsSchema),
  analyticsControllers.getVisitorAnalytics,
);

export const analyticsRoutes = router;
