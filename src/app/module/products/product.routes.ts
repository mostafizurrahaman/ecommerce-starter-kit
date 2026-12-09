import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { multerFactory } from "@/app/utils";
import { productControllers } from "./product.controllers";
import { productValidations } from "./product.validations";

const router: Router = express.Router();

const productFilesUpload = multerFactory({
  category: "image",
  maxSizeInMB: 5,
}).fields([
  { name: "thumbnailImage", maxCount: 1 },
  { name: "ogImage", maxCount: 1 },
]);

const galleryImagesUpload = multerFactory({
  category: "image",
  maxSizeInMB: 5,
}).array("images", 10);

// ==========================================
// Product Listing & Creation
// ==========================================

router.post(
  "/",
  auth("super_admin", "admin"),
  productFilesUpload,
  validateRequest(productValidations.createProductSchema),
  productControllers.createProduct,
);

router.get(
  "/stats",
  auth("super_admin", "admin", "moderator"),
  productControllers.getProductStats,
);

router.get(
  "/all",
  auth("super_admin", "admin", "moderator"),
  validateRequest(productValidations.getAllProductsSchema),
  productControllers.getAllProducts,
);

router.get(
  "/active",
  validateRequest(productValidations.getAllActiveProductsSchema),
  productControllers.getAllActiveProducts,
);

// ==========================================
// Product Details, Update & Status
// ==========================================

router.get(
  "/:slug/details",
  validateRequest(productValidations.getProductBySlugSchema),
  productControllers.getProductBySlug,
);

router.get(
  "/:id",
  validateRequest(productValidations.getProductByIdSchema),
  productControllers.getProductById,
);

router.patch(
  "/:id",
  auth("super_admin", "admin"),
  productFilesUpload,
  validateRequest(productValidations.updateProductByIdSchema),
  productControllers.updateProductById,
);

router.patch(
  "/:id/status",
  auth("super_admin", "admin"),
  validateRequest(productValidations.updateProductStatusSchema),
  productControllers.updateProductStatus,
);

router.patch(
  "/:id/featured",
  auth("super_admin", "admin"),
  validateRequest(productValidations.toggleProductFeaturedSchema),
  productControllers.toggleProductFeatured,
);

router.delete(
  "/:id",
  auth("super_admin", "admin"),
  validateRequest(productValidations.deleteProductByIdSchema),
  productControllers.deleteProductById,
);

// ==========================================
// Variant Routes
// ==========================================

router.post(
  "/:productId/variants",
  auth("super_admin", "admin"),
  validateRequest(productValidations.createVariantSchema),
  productControllers.createVariant,
);

router.get(
  "/:productId/variants",
  validateRequest(productValidations.getProductVariantsSchema),
  productControllers.getProductVariants,
);

router.patch(
  "/:productId/variants/:variantId/default",
  auth("super_admin", "admin"),
  validateRequest(productValidations.variantParamsSchema),
  productControllers.setDefaultVariant,
);

router.patch(
  "/:productId/variants/:variantId",
  auth("super_admin", "admin"),
  validateRequest(productValidations.updateVariantByIdSchema),
  productControllers.updateVariantById,
);

router.delete(
  "/:productId/variants/:variantId",
  auth("super_admin", "admin"),
  validateRequest(productValidations.variantParamsSchema),
  productControllers.deleteVariantById,
);

// ==========================================
// Product Gallery Image Routes
// ==========================================

router.post(
  "/:productId/images",
  auth("super_admin", "admin"),
  galleryImagesUpload,
  validateRequest(productValidations.uploadProductImagesSchema),
  productControllers.uploadProductImages,
);

router.patch(
  "/:productId/images/:imageId",
  auth("super_admin", "admin"),
  validateRequest(productValidations.updateProductImageSchema),
  productControllers.updateProductImageById,
);

router.delete(
  "/:productId/images/:imageId",
  auth("super_admin", "admin"),
  validateRequest(productValidations.deleteProductImageSchema),
  productControllers.deleteProductImageById,
);

export const productRoutes = router;
