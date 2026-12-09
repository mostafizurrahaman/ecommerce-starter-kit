import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { multerFactory } from "@/app/utils/multer";
import { bannerControllers } from "./banner.controllers";
import { bannerValidations } from "./banners.validations";

const router: Router = express.Router();

// Public active banners (static route before /:id)
router.get("/active", bannerControllers.getActiveBanners);

// Admin & moderator management routes
router.get(
  "/stats",
  auth("super_admin", "admin", "moderator"),
  bannerControllers.getBannerStats,
);

router.post(
  "/",
  auth("super_admin", "admin", "moderator"),
  multerFactory({
    category: "image",
    maxSizeInMB: 5,
  }).single("image"),
  validateRequest(bannerValidations.createBannerSchema),
  bannerControllers.createBanner,
);

router.get(
  "/",
  auth("super_admin", "admin", "moderator"),
  validateRequest(bannerValidations.getAllBannersSchema),
  bannerControllers.getAllBanners,
);

router.get(
  "/:id",
  validateRequest(bannerValidations.bannerIdParamsSchema),
  bannerControllers.getBannerById,
);

router.patch(
  "/:id",
  auth("super_admin", "admin", "moderator"),
  multerFactory({
    category: "image",
    maxSizeInMB: 5,
  }).single("image"),
  validateRequest(bannerValidations.updateBannerSchema),
  bannerControllers.updateBannerById,
);

router.delete(
  "/:id",
  auth("super_admin", "admin"),
  validateRequest(bannerValidations.bannerIdParamsSchema),
  bannerControllers.deleteBannerById,
);

export const bannerRoutes = router;
