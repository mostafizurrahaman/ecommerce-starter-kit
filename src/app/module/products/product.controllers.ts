import httpStatus from "@/app/constants/http-status";
import type { IProductFiles } from "@/app/interfaces/file.types";
import type { TMulterFile } from "@/app/interfaces/multer.types";
import { catchAsync, sendResponse } from "@/app/utils";
import { getUserFromRequest } from "@/app/utils/get-user-from-req";
import { productServices } from "./product.services";
import type {
  TGetAllActiveProductsQuery,
  TGetAllProductsQuery,
  TGetProductVariantsQuery,
} from "./product.validations";

// ==========================================
// Product Controllers
// ==========================================

const createProduct = catchAsync(async (req, res) => {
  const files = req.files as unknown as IProductFiles;
  const user = await getUserFromRequest(req);

  const result = await productServices.createProduct(req.body, files, user.id);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Product created successfully.",
    data: result,
  });
});

const updateProductById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const files = req.files as unknown as IProductFiles;

  const result = await productServices.updateProductById(id, req.body, files);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Product updated successfully.",
    data: result,
  });
});

const getProductById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await productServices.getProductById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Product retrieved successfully.",
    data: result,
  });
});

const getProductBySlug = catchAsync(async (req, res) => {
  const slug = (req.params.slug as string).trim();
  const result = await productServices.getProductBySlug(slug);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Product retrieved successfully.",
    data: result,
  });
});

const getAllProducts = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllProductsQuery;
  const result = await productServices.getAllProducts(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "All products retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getAllActiveProducts = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllActiveProductsQuery;
  const result = await productServices.getAllActiveProducts(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "All active products retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const updateProductStatus = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const { status } = req.body;

  const result = await productServices.updateProductStatusById(id, status);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: `Product status updated to ${status} successfully.`,
    data: result,
  });
});

const toggleProductFeatured = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await productServices.toggleProductFeatured(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result?.isFeatured
      ? "Product marked as featured successfully."
      : "Product removed from featured successfully.",
    data: result,
  });
});

const deleteProductById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await productServices.deleteProductById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Product deleted successfully.",
    data: result,
  });
});

// ==========================================
// Variant Controllers
// ==========================================

const createVariant = catchAsync(async (req, res) => {
  const productId = req.params.productId as string;
  const result = await productServices.createVariant(productId, req.body);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Variant created successfully.",
    data: result,
  });
});

const getProductVariants = catchAsync(async (req, res) => {
  const productId = req.params.productId as string;
  const query = req.validQuery as TGetProductVariantsQuery;

  const result = await productServices.getProductVariants(productId, query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Product variants retrieved successfully.",
    data: result,
  });
});

const updateVariantById = catchAsync(async (req, res) => {
  const productId = req.params.productId as string;
  const variantId = req.params.variantId as string;

  const result = await productServices.updateVariantById(
    productId,
    variantId,
    req.body,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Variant updated successfully.",
    data: result,
  });
});

const setDefaultVariant = catchAsync(async (req, res) => {
  const productId = req.params.productId as string;
  const variantId = req.params.variantId as string;

  const result = await productServices.setDefaultVariant(productId, variantId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Default variant updated successfully.",
    data: result,
  });
});

const deleteVariantById = catchAsync(async (req, res) => {
  const productId = req.params.productId as string;
  const variantId = req.params.variantId as string;

  const result = await productServices.deleteVariantById(productId, variantId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Variant deleted successfully.",
    data: result,
  });
});

// ==========================================
// Product Image Controllers
// ==========================================

const uploadProductImages = catchAsync(async (req, res) => {
  const productId = req.params.productId as string;
  const files = (req.files as TMulterFile[] | undefined) ?? [];

  const result = await productServices.uploadProductImages(
    productId,
    req.body,
    files,
  );

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Product images uploaded successfully.",
    data: result,
  });
});

const updateProductImageById = catchAsync(async (req, res) => {
  const productId = req.params.productId as string;
  const imageId = req.params.imageId as string;

  const result = await productServices.updateProductImageById(
    productId,
    imageId,
    req.body,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Product image updated successfully.",
    data: result,
  });
});

const deleteProductImageById = catchAsync(async (req, res) => {
  const productId = req.params.productId as string;
  const imageId = req.params.imageId as string;

  const result = await productServices.deleteProductImageById(
    productId,
    imageId,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Product image deleted successfully.",
    data: result,
  });
});

const getProductStats = catchAsync(async (_req, res) => {
  const result = await productServices.getProductStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Product stats retrieved successfully.",
    data: result,
  });
});

export const productControllers = {
  createProduct,
  updateProductById,
  getProductById,
  getProductBySlug,
  getAllProducts,
  getAllActiveProducts,
  updateProductStatus,
  toggleProductFeatured,
  deleteProductById,
  createVariant,
  getProductVariants,
  updateVariantById,
  setDefaultVariant,
  deleteVariantById,
  uploadProductImages,
  updateProductImageById,
  deleteProductImageById,
  getProductStats,
};
