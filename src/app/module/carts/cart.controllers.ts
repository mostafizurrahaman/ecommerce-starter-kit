import { configs } from "@/app/configs";
import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse, setCookie } from "@/app/utils";
import { getUserFromRequest } from "@/app/utils/get-user-from-req";
import { cartServices } from "./cart.services";
import {
  CART_SESSION_COOKIE_NAME,
  extractSessionToken,
  resolveCartActor,
} from "./cart.utils";

const getMyCart = catchAsync(async (req, res) => {
  const actor = await resolveCartActor(req);
  const result = await cartServices.getMyCart(actor);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Cart retrieved successfully.",
    data: result,
  });
});

const addItemToCart = catchAsync(async (req, res) => {
  const actor = await resolveCartActor(req);
  const { cart, newSessionToken } = await cartServices.addItemToCart(
    actor,
    req.body,
  );

  if (newSessionToken) {
    setCookie(res, CART_SESSION_COOKIE_NAME, newSessionToken, {
      httpOnly: true,
      secure: configs.nodeEnv === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
      path: "/",
    });
  }

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Item added to cart successfully.",
    data: cart,
  });
});

const updateCartItemQuantity = catchAsync(async (req, res) => {
  const actor = await resolveCartActor(req);
  const itemId = req.params.itemId as string;

  const result = await cartServices.updateCartItemQuantity(
    actor,
    itemId,
    req.body,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Cart item quantity updated successfully.",
    data: result,
  });
});

const removeCartItem = catchAsync(async (req, res) => {
  const actor = await resolveCartActor(req);
  const itemId = req.params.itemId as string;

  const result = await cartServices.removeCartItem(actor, itemId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Item removed from cart successfully.",
    data: result,
  });
});

const clearCart = catchAsync(async (req, res) => {
  const actor = await resolveCartActor(req);
  const result = await cartServices.clearCart(actor);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Cart cleared successfully.",
    data: result,
  });
});

const applyCouponToCart = catchAsync(async (req, res) => {
  const actor = await resolveCartActor(req);
  const result = await cartServices.applyCouponToCart(actor, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupon applied to cart successfully.",
    data: result,
  });
});

const removeCouponFromCart = catchAsync(async (req, res) => {
  const actor = await resolveCartActor(req);
  const result = await cartServices.removeCouponFromCart(actor);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupon removed from cart successfully.",
    data: result,
  });
});

const mergeGuestCart = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const sessionToken = req.body?.sessionToken ?? extractSessionToken(req);

  const result = await cartServices.mergeGuestCart(user.id, sessionToken);

  if (req.cookies?.[CART_SESSION_COOKIE_NAME]) {
    res.clearCookie(CART_SESSION_COOKIE_NAME, { path: "/" });
  }

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Guest cart merged successfully.",
    data: result,
  });
});

export const cartControllers = {
  getMyCart,
  addItemToCart,
  updateCartItemQuantity,
  removeCartItem,
  clearCart,
  applyCouponToCart,
  removeCouponFromCart,
  mergeGuestCart,
};
