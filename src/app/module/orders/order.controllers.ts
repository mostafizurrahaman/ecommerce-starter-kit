import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse } from "@/app/utils";
import { getUserFromRequest } from "@/app/utils/get-user-from-req";
import { resolveCartActor } from "@/app/module/carts/cart.utils";
import { orderServices } from "./order.services";
import type {
  TGetAllOrdersAdminQuery,
  TGetMyOrdersQuery,
} from "./order.validations";

const createOrder = catchAsync(async (req, res) => {
  const actor = await resolveCartActor(req);
  const result = await orderServices.createOrder(actor, req.body);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Order placed successfully.",
    data: result,
  });
});

const createAdminOrder = catchAsync(async (req, res) => {
  const result = await orderServices.createAdminOrder(req.body);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Order created by admin successfully.",
    data: result,
  });
});

const getMyOrders = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const query = req.validQuery as TGetMyOrdersQuery;
  const result = await orderServices.getMyOrders(user.id, query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Orders retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getMyOrderById = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const id = req.params.id as string;
  const result = await orderServices.getMyOrderById(id, user.id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Order retrieved successfully.",
    data: result,
  });
});

const trackOrderByNumber = catchAsync(async (req, res) => {
  const orderNumber = req.params.orderNumber as string;
  const query = req.validQuery as { phone: string };
  const result = await orderServices.trackOrderByNumber(
    orderNumber,
    query.phone,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Order retrieved successfully.",
    data: result,
  });
});

const cancelMyOrder = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const id = req.params.id as string;
  const result = await orderServices.cancelMyOrder(id, user.id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Order cancelled successfully.",
    data: result,
  });
});

const getAllOrdersAdmin = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllOrdersAdminQuery;
  const result = await orderServices.getAllOrdersAdmin(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "All orders retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getOrderByIdAdmin = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await orderServices.getOrderByIdAdmin(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Order retrieved successfully.",
    data: result,
  });
});

const updateOrderStatus = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const id = req.params.id as string;
  const result = await orderServices.updateOrderStatus(id, req.body, user.id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Order status updated successfully.",
    data: result,
  });
});

const updatePaymentStatus = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await orderServices.updatePaymentStatus(id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Order payment status updated successfully.",
    data: result,
  });
});

const getOrderStats = catchAsync(async (_req, res) => {
  const result = await orderServices.getOrderStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Order stats retrieved successfully.",
    data: result,
  });
});

export const orderControllers = {
  createOrder,
  createAdminOrder,
  getMyOrders,
  getMyOrderById,
  trackOrderByNumber,
  cancelMyOrder,
  getAllOrdersAdmin,
  getOrderByIdAdmin,
  updateOrderStatus,
  updatePaymentStatus,
  getOrderStats,
};
