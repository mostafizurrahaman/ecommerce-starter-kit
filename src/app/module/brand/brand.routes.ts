import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { multerFactory } from "@/app/utils";
import express, { Router } from "express";
import { brandControllers } from "./brand.controllers";
import { brandValidations } from "./brand.validation";

const router: Router = express.Router();

router.post(
  "/",
  multerFactory({
    category: "image",
    maxSizeInMB: 5,
  }).fields([
    {
      name: "brandImage",
      maxCount: 1,
    },
    {
      name: "ogImage",
      maxCount: 1,
    },
  ]),
  auth("super_admin", "admin", "moderator"),
  validateRequest(brandValidations.createBrandSchema),
  brandControllers.createBrand,
);

router.patch(
  "/:id",
  multerFactory({
    category: "image",
    maxSizeInMB: 5,
  }).fields([
    {
      name: "brandImage",
      maxCount: 1,
    },
    {
      name: "ogImage",
      maxCount: 1,
    },
  ]),
  auth("super_admin", "admin", "moderator"),
  validateRequest(brandValidations.updateBrandSchemaByIdSchema),
  brandControllers.updatedBrand,
);
router.get(
  "/stats",
  auth("super_admin", "admin", "moderator"),
  brandControllers.getBrandStats,
);

router.get(
  "/all",
  auth("super_admin", "admin", "moderator"),
  validateRequest(brandValidations.getAllBrandsSchema),
  brandControllers.getAllBrands,
);

router.get(
  "/active",
  validateRequest(brandValidations.getAllActiveBrandSchema),
  brandControllers.getAllActiveBrands,
);

router.get(
  "/:id",
  validateRequest(brandValidations.getBrandByIdSchema),
  brandControllers.getBrandByID,
);

router.get(
  "/:slug/details",
  validateRequest(brandValidations.getBrandBySlugSchema),
  brandControllers.getBrandBySlug,
);

router.patch(
  "/:id/status",
  auth("super_admin", "admin", "moderator"),
  validateRequest(brandValidations.updateBrandStatusSchemaByID),
  brandControllers.updateStatusByID,
);

router.patch(
  "/:id/featured",
  auth("super_admin", "admin", "moderator"),
  validateRequest(brandValidations.toggleFeaturedSchema),
  brandControllers.toggleFeatured,
);

router.delete(
  "/:id",
  auth("super_admin", "admin", "moderator"),
  validateRequest(brandValidations.deleteBrandByIdSchema),
  brandControllers.deleteBrandById,
);

export const brandRoutes = router;
