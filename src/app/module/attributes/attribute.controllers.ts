import httpStatus from "@/app/constants/http-status";
import type { TMulterFile } from "@/app/interfaces/multer.types";
import { catchAsync, sendResponse } from "@/app/utils";
import { attributeServices } from "./attribute.services";
import type {
  TGetAllAttributeQuery,
  TGetAttributeValuesQuery,
} from "./attribute.validations";

// ==========================================
// Attribute Controllers
// ==========================================

const createAttribute = catchAsync(async (req, res) => {
  const result = await attributeServices.createAttribute(req.body);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Attribute created successfully.",
    data: result,
  });
});

const updateAttributeById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await attributeServices.updateAttributeById(id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute updated successfully.",
    data: result,
  });
});

const getAttributeById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await attributeServices.getAttributeById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute retrieved successfully.",
    data: result,
  });
});

const getAttributeBySlug = catchAsync(async (req, res) => {
  const slug = (req.params.slug as string).trim();
  const result = await attributeServices.getAttributeBySlug(slug);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute retrieved successfully.",
    data: result,
  });
});

const getAllAttributes = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllAttributeQuery;
  const result = await attributeServices.getAllAttributes(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attributes retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const deleteAttributeById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await attributeServices.deleteAttributeById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute deleted successfully.",
    data: result,
  });
});

// ==========================================
// Attribute Value Controllers
// ==========================================

const createAttributeValue = catchAsync(async (req, res) => {
  const attributeId = req.params.attributeId as string;
  const file = req.file as TMulterFile | undefined;

  const result = await attributeServices.createAttributeValue(
    attributeId,
    req.body,
    file,
  );

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Attribute value created successfully.",
    data: result,
  });
});

const getAttributeValuesByAttributeId = catchAsync(async (req, res) => {
  const attributeId = req.params.attributeId as string;
  const query = req.validQuery as TGetAttributeValuesQuery;

  const result = await attributeServices.getAttributeValuesByAttributeId(
    attributeId,
    query,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute values retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getAttributeValueById = catchAsync(async (req, res) => {
  const valueId = req.params.valueId as string;
  const result = await attributeServices.getAttributeValueById(valueId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute value retrieved successfully.",
    data: result,
  });
});

const updateAttributeValueById = catchAsync(async (req, res) => {
  const valueId = req.params.valueId as string;
  const file = req.file as TMulterFile | undefined;

  const result = await attributeServices.updateAttributeValueById(
    valueId,
    req.body,
    file,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute value updated successfully.",
    data: result,
  });
});

const deleteAttributeValueById = catchAsync(async (req, res) => {
  const valueId = req.params.valueId as string;
  const result = await attributeServices.deleteAttributeValueById(valueId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute value deleted successfully.",
    data: result,
  });
});

// ==========================================
// Category-Attribute Assignment Controllers
// ==========================================

const assignAttributeToCategory = catchAsync(async (req, res) => {
  const attributeId = req.params.attributeId as string;
  const result = await attributeServices.assignAttributeToCategory(
    attributeId,
    req.body,
  );

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Attribute assigned to category successfully.",
    data: result,
  });
});

const getAttributesByCategoryId = catchAsync(async (req, res) => {
  const categoryId = req.params.categoryId as string;
  const result = await attributeServices.getAttributesByCategoryId(categoryId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Category attributes retrieved successfully.",
    data: result,
  });
});

const updateCategoryAttribute = catchAsync(async (req, res) => {
  const attributeId = req.params.attributeId as string;
  const categoryId = req.params.categoryId as string;

  const result = await attributeServices.updateCategoryAttribute(
    attributeId,
    categoryId,
    req.body,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Category attribute assignment updated successfully.",
    data: result,
  });
});

const removeAttributeFromCategory = catchAsync(async (req, res) => {
  const attributeId = req.params.attributeId as string;
  const categoryId = req.params.categoryId as string;

  const result = await attributeServices.removeAttributeFromCategory(
    attributeId,
    categoryId,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Attribute removed from category successfully.",
    data: result,
  });
});

export const attributeControllers = {
  createAttribute,
  updateAttributeById,
  getAttributeById,
  getAttributeBySlug,
  getAllAttributes,
  deleteAttributeById,
  createAttributeValue,
  getAttributeValuesByAttributeId,
  getAttributeValueById,
  updateAttributeValueById,
  deleteAttributeValueById,
  assignAttributeToCategory,
  getAttributesByCategoryId,
  updateCategoryAttribute,
  removeAttributeFromCategory,
};
