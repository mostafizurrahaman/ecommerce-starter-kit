import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse } from "@/app/utils";
import { couponServices } from "./coupon.services";
import { resolveOptionalAuthUserId } from "./coupon.utils";
import type {
  TGetAllCouponsQuery,
  TGetCouponUsagesQuery,
} from "./coupon.validations";

const createCoupon = catchAsync(async (req, res) => {
  const result = await couponServices.createCoupon(req.body);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Coupon created successfully.",
    data: result,
  });
});

const updateCouponById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await couponServices.updateCouponById(id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupon updated successfully.",
    data: result,
  });
});

const getAllCoupons = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllCouponsQuery;
  const result = await couponServices.getAllCoupons(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupons retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getCouponById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await couponServices.getCouponById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupon retrieved successfully.",
    data: result,
  });
});

const getCouponUsages = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const query = req.validQuery as TGetCouponUsagesQuery;

  const result = await couponServices.getCouponUsages(id, query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupon usages retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const updateCouponStatus = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const { isActive } = req.body;

  const result = await couponServices.updateCouponStatusById(id, isActive);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: `Coupon ${isActive ? "activated" : "deactivated"} successfully.`,
    data: result,
  });
});

const deleteCouponById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await couponServices.deleteCouponById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupon deleted successfully.",
    data: result,
  });
});

const validateCoupon = catchAsync(async (req, res) => {
  const userId = await resolveOptionalAuthUserId(req);
  const result = await couponServices.validateCoupon(req.body, userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupon is valid.",
    data: result,
  });
});

const getCouponStats = catchAsync(async (_req, res) => {
  const result = await couponServices.getCouponStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Coupon stats retrieved successfully.",
    data: result,
  });
});

export const couponControllers = {
  createCoupon,
  updateCouponById,
  getAllCoupons,
  getCouponById,
  getCouponUsages,
  updateCouponStatus,
  deleteCouponById,
  validateCoupon,
  getCouponStats,
};
