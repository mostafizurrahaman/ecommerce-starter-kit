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


