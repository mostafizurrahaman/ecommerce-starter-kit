import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { couponControllers } from "./coupon.controllers";
import { couponValidations } from "./coupon.validations";

const router: Router = express.Router();

// Storefront / customer coupon validation (supports both guests and authenticated users)
router.post(
  "/validate",
  validateRequest(couponValidations.validateCouponSchema),
  couponControllers.validateCoupon,
);

// Admin coupon CRUD & usage tracking
router.post(
  "/",
  auth("super_admin", "admin"),
  validateRequest(couponValidations.createCouponSchema),
  couponControllers.createCoupon,
);

router.get(
  "/stats",
  auth("super_admin", "admin", "moderator"),
  couponControllers.getCouponStats,
);

router.get(
  "/",
  auth("super_admin", "admin", "moderator"),
  validateRequest(couponValidations.getAllCouponsSchema),
  couponControllers.getAllCoupons,
);

router.get(
  "/:id/usages",
  auth("super_admin", "admin", "moderator"),
  validateRequest(couponValidations.getCouponUsagesSchema),
  couponControllers.getCouponUsages,
);

router.get(
  "/:id",
  auth("super_admin", "admin", "moderator"),
  validateRequest(couponValidations.getCouponByIdSchema),
  couponControllers.getCouponById,
);

router.patch(
  "/:id/status",
  auth("super_admin", "admin"),
  validateRequest(couponValidations.updateCouponStatusSchema),
  couponControllers.updateCouponStatus,
);

router.patch(
  "/:id",
  auth("super_admin", "admin"),
  validateRequest(couponValidations.updateCouponByIdSchema),
  couponControllers.updateCouponById,
);

router.delete(
  "/:id",
  auth("super_admin", "admin"),
  validateRequest(couponValidations.deleteCouponByIdSchema),
  couponControllers.deleteCouponById,
);

export const couponRoutes = router;
