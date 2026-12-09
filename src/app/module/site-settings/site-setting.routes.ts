import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { siteSettingControllers } from "./site-setting.controllers";
import { siteSettingValidations } from "./site-setting.validations";

const router: Router = express.Router();

// Public storefront & theme endpoints
router.get("/", siteSettingControllers.getAllSiteSettings);
router.get("/themes/presets", siteSettingControllers.getThemePresets);

router.get(
  "/:key",
  validateRequest(siteSettingValidations.settingKeyParamsSchema),
  siteSettingControllers.getSiteSettingByKey,
);

// Admin-only setting mutations
router.put(
  "/:key",
  auth("super_admin", "admin"),
  validateRequest(siteSettingValidations.upsertSettingSchema),
  siteSettingControllers.upsertSiteSetting,
);

router.patch(
  "/:key",
  auth("super_admin", "admin"),
  validateRequest(siteSettingValidations.patchSettingSchema),
  siteSettingControllers.patchSiteSetting,
);

router.delete(
  "/:key",
  auth("super_admin"),
  validateRequest(siteSettingValidations.settingKeyParamsSchema),
  siteSettingControllers.deleteSiteSettingByKey,
);

export const siteSettingRoutes = router;
