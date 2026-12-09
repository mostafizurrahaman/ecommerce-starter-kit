import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { multerFactory } from "@/app/utils/multer";
import { mediaUploadControllers } from "./media-upload.controllers";
import { mediaUploadValidations } from "./media-upload.validations";

const router: Router = express.Router();

// Cleanup stale pending media uploads (static route before /:id)
router.get(
  "/stats",
  auth("super_admin", "admin", "moderator"),
  mediaUploadControllers.getMediaUploadStats,
);

router.delete(
  "/cleanup/pending",
  auth("super_admin", "admin"),
  validateRequest(mediaUploadValidations.cleanupPendingMediaSchema),
  mediaUploadControllers.cleanupPendingMedia,
);

router.post(
  "/",
  auth("super_admin", "admin", "moderator"),
  multerFactory({
    category: "image",
    maxSizeInMB: 10,
  }).array("files", 10),
  validateRequest(mediaUploadValidations.uploadMediaSchema),
  mediaUploadControllers.uploadMediaFiles,
);

router.get(
  "/",
  auth("super_admin", "admin", "moderator"),
  validateRequest(mediaUploadValidations.getAllMediaUploadsSchema),
  mediaUploadControllers.getAllMediaUploads,
);

router.get(
  "/:id",
  auth("super_admin", "admin", "moderator"),
  validateRequest(mediaUploadValidations.mediaIdParamsSchema),
  mediaUploadControllers.getMediaUploadById,
);

router.patch(
  "/:id/status",
  auth("super_admin", "admin", "moderator"),
  validateRequest(mediaUploadValidations.updateMediaStatusSchema),
  mediaUploadControllers.updateMediaStatus,
);

router.delete(
  "/:id",
  auth("super_admin", "admin", "moderator"),
  validateRequest(mediaUploadValidations.mediaIdParamsSchema),
  mediaUploadControllers.deleteMediaUpload,
);

export const mediaUploadRoutes = router;
