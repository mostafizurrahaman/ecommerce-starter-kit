import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { orderControllers } from "./order.controllers";
import { orderValidations } from "./order.validations";

const router: Router = express.Router();

// Guest or authenticated checkout
router.post(
  "/",
  validateRequest(orderValidations.createOrderSchema),
  orderControllers.createOrder,
);

// Admin order creation on behalf of a customer or walk-in/phone order
router.post(
  "/admin",
  auth("super_admin", "admin", "moderator"),
  validateRequest(orderValidations.createAdminOrderSchema),
  orderControllers.createAdminOrder,
);

// Public order tracking by orderNumber + customer phone (static route before /:id)
router.get(
  "/track/:orderNumber",
  validateRequest(orderValidations.trackOrderSchema),
  orderControllers.trackOrderByNumber,
);

// Authenticated customer routes (static /my-orders before /:id)
router.get(
  "/my-orders",
  auth(),
  validateRequest(orderValidations.getMyOrdersSchema),
  orderControllers.getMyOrders,
);

router.get(
  "/my-orders/:id",
  auth(),
  validateRequest(orderValidations.orderIdParamsSchema),
  orderControllers.getMyOrderById,
);

router.patch(
  "/:id/cancel",
  auth(),
  validateRequest(orderValidations.orderIdParamsSchema),
  orderControllers.cancelMyOrder,
);

// Admin & moderator routes
router.get(
  "/stats",
  auth("super_admin", "admin", "moderator"),
  orderControllers.getOrderStats,
);

router.get(
  "/",
  auth("super_admin", "admin", "moderator"),
  validateRequest(orderValidations.getAllOrdersAdminSchema),
  orderControllers.getAllOrdersAdmin,
);

router.get(
  "/:id",
  auth("super_admin", "admin", "moderator"),
  validateRequest(orderValidations.orderIdParamsSchema),
  orderControllers.getOrderByIdAdmin,
);

router.patch(
  "/:id/status",
  auth("super_admin", "admin", "moderator"),
  validateRequest(orderValidations.updateOrderStatusSchema),
  orderControllers.updateOrderStatus,
);

router.patch(
  "/:id/payment-status",
  auth("super_admin", "admin"),
  validateRequest(orderValidations.updatePaymentStatusSchema),
  orderControllers.updatePaymentStatus,
);

export const orderRoutes = router;
