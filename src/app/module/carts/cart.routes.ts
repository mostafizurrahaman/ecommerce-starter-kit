import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { cartControllers } from "./cart.controllers";
import { cartValidations } from "./cart.validations";

const router: Router = express.Router();

// Cart retrieval & clear (supports authenticated user or guest sessionToken)
router.get("/", cartControllers.getMyCart);
router.delete("/", cartControllers.clearCart);

// Merge guest cart into authenticated user's cart
router.post(
  "/merge",
  auth(),
  validateRequest(cartValidations.mergeGuestCartSchema),
  cartControllers.mergeGuestCart,
);

// Coupon apply / remove on cart
router.post(
  "/coupon",
  validateRequest(cartValidations.applyCartCouponSchema),
  cartControllers.applyCouponToCart,
);
router.delete("/coupon", cartControllers.removeCouponFromCart);

// Cart items CRUD
router.post(
  "/items",
  validateRequest(cartValidations.addCartItemSchema),
  cartControllers.addItemToCart,
);

router.patch(
  "/items/:itemId",
  validateRequest(cartValidations.updateCartItemSchema),
  cartControllers.updateCartItemQuantity,
);

router.delete(
  "/items/:itemId",
  validateRequest(cartValidations.deleteCartItemSchema),
  cartControllers.removeCartItem,
);

export const cartRoutes = router;
