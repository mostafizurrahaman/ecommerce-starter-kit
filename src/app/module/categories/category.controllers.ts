import type { ICategoryFiles } from "@/app/interfaces/file.types";
import { catchAsync, sendResponse } from "@/app/utils";
import { CategoryServices } from "./category.services";
import httpStatus from "@/app/constants/http-status";
import type {
  TGetAllActiveCategoryQueryType,
  TGetAllCategoryQueryType,
} from "./category.validations";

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

const getAllActiveCategories = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllActiveCategoryQueryType;

  const result = await CategoryServices.getAllActiveCategories(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "All active categories are retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const toggleFeatured = catchAsync(async (req, res) => {
  const categoryId = req.params.id as string;

  const result = await CategoryServices.toggleIsFeatured(categoryId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.isFeatured
      ? "Category marked as featured successfully."
      : "Category removed from featured successfully.",
    data: result,
  });
});

const toggleShowNavbar = catchAsync(async (req, res) => {
  const categoryId = req.params.id as string;

  const result = await CategoryServices.toggleShowNavbar(categoryId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.isFeatured
      ? "Category added to navbar successfully."
      : "Category removed from navbar successfully.",
    data: result,
  });
});

const updateStatus = catchAsync(async (req, res) => {
  const categoryId = req.params.id as string;
  const body = req.body;

  const result = await CategoryServices.updateStatus(categoryId, body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message,
    data: result,
  });
});

const getNavbarCategoriesTree = catchAsync(async (req, res) => {
  const result = await CategoryServices.getNavbarCategoriesTree();
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Navbar categories navigation retrieved successfully.",
    data: result,
  });
});

const getCategoryStats = catchAsync(async (_req, res) => {
  const result = await CategoryServices.getCategoryStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Category stats retrieved successfully.",
    data: result,
  });
});

export const CategoryController = {
  createCategory,
  updateCategoryById,
  getCategoryByID,
  getCategoryBySlug,
  getAllCategories,
  getAllActiveCategories,
  toggleFeatured,
  toggleShowNavbar,
  updateStatus,
  getNavbarCategoriesTree,
  getCategoryStats,
};
