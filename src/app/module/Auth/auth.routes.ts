import express, { Router } from "express";
import { validateRequest } from "@/app/middlewares/validate-request";
import { auth } from "@/app/middlewares/auth";
import { multerFactory } from "@/app/utils/multer";
import { authValidations } from "./auth.validations";
import { authControllers } from "./auth.controllers";

const router: Router = express.Router();

router.post(
  "/signup",
  multerFactory({
    category: "image",
    maxSizeInMB: 10,
  }).single("profileImage"),
  validateRequest(authValidations.createUserSchema),
  authControllers.createUser,
);

router.post(
  "/resend-signup-otp",
  validateRequest(authValidations.resendSignupOTPSchema),
  authControllers.resendSignupOTP,
);

router.post(
  "/verify-signup-otp",
  validateRequest(authValidations.verifySignupOTPSchema),
  authControllers.verifySignupOTP,
);

router.post(
  "/login",
  validateRequest(authValidations.loginSchema),
  authControllers.customerLogin,
);
router.post(
  "/admin-login",
  validateRequest(authValidations.loginSchema),
  authControllers.adminLogin,
);

router.post(
  "/forgot-password",
  validateRequest(authValidations.forgotPasswordSchema),
  authControllers.forgotPassword,
);

router.post(
  "/verify-reset-otp",
  validateRequest(authValidations.verifyResetPasswordOTPSchema),
  authControllers.verifyResetPasswordOTP,
);

router.post(
  "/reset-password",
  validateRequest(authValidations.resetPasswordSchema),
  authControllers.resetPassword,
);

router.post(
  "/change-password",
  auth(),
  validateRequest(authValidations.changePasswordSchema),
  authControllers.changePassword,
);

router.post(
  "/refresh-token",
  validateRequest(authValidations.refreshTokenSchema),
  authControllers.refreshToken,
);

// Clears the HTTP-only refresh token cookie. Public: an expired session must still be able to log out.
router.post("/logout", authControllers.logout);

router.post(
  "/change-profile",
  multerFactory({
    category: "image",
    maxSizeInMB: 5,
  }).single("profileImage"),
  auth(),
  authControllers.changeProfilePicture,
);

export const authRoutes = router;
