import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { multerFactory } from "@/app/utils";
import express, { Router } from "express";
import { brandValidations } from "../banner/banners.validations";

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
  brandController
);
