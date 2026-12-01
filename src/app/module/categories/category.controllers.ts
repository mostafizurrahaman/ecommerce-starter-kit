import type { ICategoryFiles } from "@/app/interfaces/file.types";
import { catchAsync, sendResponse } from "@/app/utils";
import { CategoryServices } from "./category.services";
import httpStatus from "@/app/constants/http-status";
import type { TGetAllCategoryQueryType } from "./category.validations";

const createCategory = catchAsync(async (req, res) => {
  const files = req.files as unknown as ICategoryFiles;

  const result = await CategoryServices.createCategory(req.body, files);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Category has been created successfully.",
    data: result,
  });
});

const updateCategoryById = catchAsync(async (req, res) => {
  const categoryId = req.params.id as string;
  const files = req.files as unknown as ICategoryFiles;

  const result = await CategoryServices.updateCategoryByID(
    categoryId,
    req.body,
    files,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Category has been updated successfully.",
    data: result,
  });
});

const getCategoryByID = catchAsync(async (req, res) => {
  const categoryId = req.params.id as string;

  const result = await CategoryServices.getCategoryByID(categoryId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Category is retrieved successfully.",
    data: result,
  });
});

const getCategoryBySlug = catchAsync(async (req, res) => {
  const categorySlug = req.params.slug as string;

  const result = await CategoryServices.getCategoryBySlug(categorySlug?.trim());

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Category is retrieved successfully.",
    data: result,
  });
});

const getAllCategories = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllCategoryQueryType;

  const result = await CategoryServices.getAllCategories(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "All categories are retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

export const CategoryController = {
  createCategory,
  updateCategoryById,
  getCategoryByID,
  getCategoryBySlug,
  getAllCategories,
};
