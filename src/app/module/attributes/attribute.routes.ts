import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { multerFactory } from "@/app/utils";
import { attributeControllers } from "./attribute.controllers";
import { attributeValidations } from "./attribute.validations";

const router: Router = express.Router();

const swatchImageUpload = multerFactory({
  category: "image",
  maxSizeInMB: 5,
}).single("image");

// ==========================================
// Attribute Value Routes (static prefixes first)
// ==========================================

router.get(
  "/values/:valueId",
  validateRequest(attributeValidations.getAttributeValueByIdSchema),
  attributeControllers.getAttributeValueById,
);

router.patch(
  "/values/:valueId",
  auth("super_admin", "admin"),
  swatchImageUpload,
  validateRequest(attributeValidations.updateAttributeValueByIdSchema),
  attributeControllers.updateAttributeValueById,
);

router.delete(
  "/values/:valueId",
  auth("super_admin", "admin"),
  validateRequest(attributeValidations.deleteAttributeValueByIdSchema),
  attributeControllers.deleteAttributeValueById,
);

// ==========================================
// Category-Attribute Routes
// ==========================================

router.get(
  "/category/:categoryId",
  validateRequest(attributeValidations.getAttributesByCategoryIdSchema),
  attributeControllers.getAttributesByCategoryId,
);

// ==========================================
// Attribute Routes
// ==========================================

router.post(
  "/",
  auth("super_admin", "admin"),
  validateRequest(attributeValidations.createAttributeSchema),
  attributeControllers.createAttribute,
);

router.get(
  "/",
  validateRequest(attributeValidations.getAllAttributesSchema),
  attributeControllers.getAllAttributes,
);

router.get(
  "/:slug/details",
  validateRequest(attributeValidations.getAttributeBySlugSchema),
  attributeControllers.getAttributeBySlug,
);

router.get(
  "/:id",
  validateRequest(attributeValidations.getAttributeByIdSchema),
  attributeControllers.getAttributeById,
);

router.patch(
  "/:id",
  auth("super_admin", "admin"),
  validateRequest(attributeValidations.updateAttributeByIdSchema),
  attributeControllers.updateAttributeById,
);

router.delete(
  "/:id",
  auth("super_admin", "admin"),
  validateRequest(attributeValidations.deleteAttributeByIdSchema),
  attributeControllers.deleteAttributeById,
);

// ==========================================
// Nested Attribute Values & Category Links
// ==========================================

router.post(
  "/:attributeId/values",
  auth("super_admin", "admin"),
  swatchImageUpload,
  validateRequest(attributeValidations.createAttributeValueSchema),
  attributeControllers.createAttributeValue,
);

router.get(
  "/:attributeId/values",
  validateRequest(attributeValidations.getAttributeValuesByAttributeIdSchema),
  attributeControllers.getAttributeValuesByAttributeId,
);

router.post(
  "/:attributeId/categories",
  auth("super_admin", "admin"),
  validateRequest(attributeValidations.assignAttributeToCategorySchema),
  attributeControllers.assignAttributeToCategory,
);

router.patch(
  "/:attributeId/categories/:categoryId",
  auth("super_admin", "admin"),
  validateRequest(attributeValidations.updateCategoryAttributeSchema),
  attributeControllers.updateCategoryAttribute,
);

router.delete(
  "/:attributeId/categories/:categoryId",
  auth("super_admin", "admin"),
  validateRequest(attributeValidations.removeAttributeFromCategorySchema),
  attributeControllers.removeAttributeFromCategory,
);

export const attributeRoutes = router;
