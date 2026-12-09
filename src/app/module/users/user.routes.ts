import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { userControllers } from "./user.controllers";
import { userValidations } from "./user.validations";

const router: Router = express.Router();

// Authenticated user's own profile routes (static /me before /:id)
router.get("/me", auth(), userControllers.getMyProfile);

router.patch(
  "/me",
  auth(),
  validateRequest(userValidations.updateMyProfileSchema),
  userControllers.updateMyProfile,
);

router.delete(
  "/me",
  auth(),
  validateRequest(userValidations.deactivateMyAccountSchema),
  userControllers.deactivateMyAccount,
);

// Admin & moderator user management routes
router.get(
  "/stats",
  auth("super_admin", "admin", "moderator"),
  userControllers.getUserStats,
);

router.get(
  "/",
  auth("super_admin", "admin", "moderator"),
  validateRequest(userValidations.getAllUsersSchema),
  userControllers.getAllUsers,
);

router.get(
  "/:id",
  auth("super_admin", "admin", "moderator"),
  validateRequest(userValidations.userIdParamsSchema),
  userControllers.getUserById,
);

router.patch(
  "/:id/status",
  auth("super_admin", "admin"),
  validateRequest(userValidations.updateUserStatusSchema),
  userControllers.updateUserStatus,
);

router.patch(
  "/:id/role",
  auth("super_admin"),
  validateRequest(userValidations.updateUserRoleSchema),
  userControllers.updateUserRole,
);

export const userRoutes = router;
