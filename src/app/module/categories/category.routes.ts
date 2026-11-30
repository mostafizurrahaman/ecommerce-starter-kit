import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { multerFactory } from "@/app/utils";
import type { Router } from "express";
import express from "express";
import { CategoryValidations } from "./category.validations";
import { CategoryController } from "./category.controllers";

const router: Router = express.Router();

router.post(
  "/",
  multerFactory({
    category: "image",
    maxSizeInMB: 5,
  }).fields([
    {
      name: "categoryImage",
      maxCount: 1,
    },
    {
      name: "ogImage",
      maxCount: 1,
    },
  ]),
  auth("super_admin", "admin", "moderator"),
  validateRequest(CategoryValidations.createCategory),
  CategoryController.createCategory,
);

router.patch(
  "/:id",
  multerFactory({
    category: "image",
    maxSizeInMB: 5,
  }).fields([
    {
      name: "categoryImage",
      maxCount: 1,
    },
    {
      name: "ogImage",
      maxCount: 1,
    },
  ]),
  auth("super_admin", "admin", "moderator"),
  validateRequest(CategoryValidations.updatedCategoryByID),
  CategoryController.updateCategoryById,
);

router.get(
  "/:id",
  auth("super_admin", "admin", "moderator", "user"),
  validateRequest(CategoryValidations.getCategoryByID),
  CategoryController.getCategoryByID,
);

export const categoryRoutes = router;
