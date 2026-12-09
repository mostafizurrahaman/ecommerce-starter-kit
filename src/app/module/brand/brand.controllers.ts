import { catchAsync, sendResponse } from "@/app/utils";
import httpStatus from "../../constants/http-status";
import { brandServices } from "./brand.services";
import type { IBrandFiles } from "../../interfaces/file.types";
import type { TBrandStatusType } from "../../db/schemas";

const createBrand = catchAsync(async (req, res) => {
  const files = req.files as unknown as IBrandFiles;

  const payload = req.body;

  const result = await brandServices.createBrand(payload, files);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Brand created successfully.",
    data: result,
  });
});

const updatedBrand = catchAsync(async (req, res) => {
  const files = req.files as unknown as IBrandFiles;

  const payload = req.body;
  const brandId = req.params.id as string;

  const result = await brandServices.updateBrand(brandId, payload, files);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Brand updated successfully.",
    data: result,
  });
});

const getBrandByID = catchAsync(async (req, res) => {
  const brandId = req.params.id as string;

  const result = await brandServices.getBrandById(brandId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Brand is retrieved successfully.",
    data: result,
  });
});

const getBrandBySlug = catchAsync(async (req, res) => {
  const slug = req.params.slug as string;

  const result = await brandServices.getBrandBySlug(slug);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Brand is retrieved successfully.",
    data: result,
  });
});

const getAllBrands = catchAsync(async (req, res) => {
  const query = req.validQuery;

  const result = await brandServices.getAllBrands(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "All brands are retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getAllActiveBrands = catchAsync(async (req, res) => {
  const query = req.validQuery;

  const result = await brandServices.getAllActiveBrands(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "All active brands are retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const updateStatusByID = catchAsync(async (req, res) => {
  const brandId = req.params.id as string;
  const status = req.body.status as TBrandStatusType;

  const result = await brandServices.updateBrandStatusById(brandId, status);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Brand status updated successfully.",
    data: result,
  });
});

const toggleFeatured = catchAsync(async (req, res) => {
  const brandId = req.params.id as string;

  const result = await brandServices.toggleFeatured(brandId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Toggle featured successfully.",
    data: result,
  });
});

const deleteBrandById = catchAsync(async (req, res) => {
  const brandId = req.params.id as string;

  const result = await brandServices.deleteBrand(brandId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Brand has been deleted successfully.",
    data: result,
  });
});

const getBrandStats = catchAsync(async (_req, res) => {
  const result = await brandServices.getBrandStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Brand stats retrieved successfully.",
    data: result,
  });
});

export const brandControllers = {
  createBrand,
  updatedBrand,
  getBrandByID,
  getBrandBySlug,
  getAllBrands,
  getAllActiveBrands,
  updateStatusByID,
  toggleFeatured,
  deleteBrandById,
  getBrandStats,
};
