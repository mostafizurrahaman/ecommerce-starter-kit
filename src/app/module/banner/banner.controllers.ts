import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse } from "@/app/utils";
import { bannerServices } from "./banner.services";
import type { TGetAllBannersQuery } from "./banners.validations";

const createBanner = catchAsync(async (req, res) => {
  const result = await bannerServices.createBanner(req.body, req.file);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Banner created successfully.",
    data: result,
  });
});

const getActiveBanners = catchAsync(async (_req, res) => {
  const result = await bannerServices.getActiveBanners();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Active banners retrieved successfully.",
    data: result,
  });
});

const getAllBanners = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllBannersQuery;
  const result = await bannerServices.getAllBanners(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Banners retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getBannerById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await bannerServices.getBannerById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Banner retrieved successfully.",
    data: result,
  });
});

const updateBannerById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await bannerServices.updateBannerById(id, req.body, req.file);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Banner updated successfully.",
    data: result,
  });
});

const deleteBannerById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await bannerServices.deleteBannerById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Banner deleted successfully.",
    data: result,
  });
});

const getBannerStats = catchAsync(async (_req, res) => {
  const result = await bannerServices.getBannerStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Banner stats retrieved successfully.",
    data: result,
  });
});

export const bannerControllers = {
  createBanner,
  getActiveBanners,
  getAllBanners,
  getBannerById,
  updateBannerById,
  deleteBannerById,
  getBannerStats,
};
