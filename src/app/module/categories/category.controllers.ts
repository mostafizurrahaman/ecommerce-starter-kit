import type { ICategoryFiles } from "@/app/interfaces/file.types";
import { catchAsync, sendResponse } from "@/app/utils";
import { CategoryServices } from "./category.services";
import httpStatus from "@/app/constants/http-status";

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

export const CategoryController = {
  createCategory,
  updateCategoryById,
  getCategoryByID,
};
