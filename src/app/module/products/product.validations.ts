import z from "zod";
import { productSortableFields } from "@/app/constants";
import { productStatusEnum } from "@/app/db/schemas";
import {
  enumStrBoolean,
  enumString,
  getBaseQuerySchema,
  integerNumber,
  metaBaseQuery,
  optionalEnumString,
  optionalNumber,
  positiveNumber,
  preprocessNullString,
  requiredNumber,
  requiredStrBoolean,
  requiredString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

const smallintField = (fieldName: string) =>
  integerNumber(fieldName)
    .min(0, { message: `${fieldName} cannot be negative` })
    .max(32767, { message: `${fieldName} cannot exceed 32767` });

const nonNegativeInt = (fieldName: string) =>
  integerNumber(fieldName).min(0, {
    message: `${fieldName} cannot be negative`,
  });

const nonNegativeNumber = (fieldName: string) =>
  requiredNumber(fieldName).min(0, {
    message: `${fieldName} cannot be negative`,
  });

const specificationsSchema = z.preprocess(
  (val) => {
    if (val === "null" || val === "") return null;
    if (typeof val === "string") {
      try {
        return JSON.parse(val);
      } catch {
        return val;
      }
    }
    return val;
  },
  z
    .record(
      requiredString("Specification key"),
      requiredString("Specification value"),
    )
    .nullable()
    .optional(),
);

const attributeValueIdsQuerySchema = z.preprocess((val) => {
  if (val === undefined || val === "" || val === "null") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    return val
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return val;
}, z.array(requiredUUID("Attribute value")).optional());

// ==========================================
// Product Validations
// ==========================================

const createProductSchema = z.object({
  body: z
    .object({
      title: preprocessNullString(
        requiredString("Title").max(255, {
          message: "Title cannot exceed 255 characters",
        }),
      ),
      shortDescription: preprocessNullString(
        requiredString("Short description")
          .max(500, {
            message: "Short description cannot exceed 500 characters",
          })
          .optional()
          .nullable(),
      ),
      description: preprocessNullString(
        requiredString("Description").optional().nullable(),
      ),
      categoryId: preprocessNullString(requiredUUID("Category")),
      brandId: preprocessNullString(
        requiredUUID("Brand").optional().nullable(),
      ),
      thumbnailAltText: preprocessNullString(
        requiredString("Thumbnail alt text")
          .max(255, {
            message: "Thumbnail alt text cannot exceed 255 characters",
          })
          .optional()
          .nullable(),
      ),
      price: preprocessNullString(positiveNumber("Price")),
      originalPrice: preprocessNullString(
        positiveNumber("Original price").optional().nullable(),
      ),
      hasVariants: requiredStrBoolean("hasVariants").optional().default(false),
      specifications: specificationsSchema,
      ...metaBaseQuery,
    })
    .refine(
      (data) =>
        data.originalPrice === undefined ||
        data.originalPrice === null ||
        data.originalPrice >= data.price,
      {
        message: "Original price cannot be less than selling price",
        path: ["originalPrice"],
      },
    ),
});

const updateProductByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Product"),
  }),
  body: z
    .object({
      title: preprocessNullString(
        requiredString("Title")
          .max(255, { message: "Title cannot exceed 255 characters" })
          .optional(),
      ),
      shortDescription: preprocessNullString(
        requiredString("Short description")
          .max(500, {
            message: "Short description cannot exceed 500 characters",
          })
          .optional()
          .nullable(),
      ),
      description: preprocessNullString(
        requiredString("Description").optional().nullable(),
      ),
      categoryId: preprocessNullString(requiredUUID("Category").optional()),
      brandId: preprocessNullString(
        requiredUUID("Brand").optional().nullable(),
      ),
      thumbnailAltText: preprocessNullString(
        requiredString("Thumbnail alt text")
          .max(255, {
            message: "Thumbnail alt text cannot exceed 255 characters",
          })
          .optional()
          .nullable(),
      ),
      price: preprocessNullString(positiveNumber("Price").optional()),
      originalPrice: preprocessNullString(
        positiveNumber("Original price").optional().nullable(),
      ),
      hasVariants: requiredStrBoolean("hasVariants").optional(),
      specifications: specificationsSchema,
      ...metaBaseQuery,
    })
    .refine(
      (data) =>
        data.price === undefined ||
        data.originalPrice === undefined ||
        data.originalPrice === null ||
        data.originalPrice >= data.price,
      {
        message: "Original price cannot be less than selling price",
        path: ["originalPrice"],
      },
    ),
});

const getProductByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Product"),
  }),
});

const getProductBySlugSchema = z.object({
  params: z.object({
    slug: requiredString("Product slug"),
  }),
});

const deleteProductByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Product"),
  }),
});

const updateProductStatusSchema = z.object({
  params: z.object({
    id: requiredUUID("Product"),
  }),
  body: z.object({
    status: enumString(productStatusEnum.enumValues, "Status"),
  }),
});

const toggleProductFeaturedSchema = z.object({
  params: z.object({
    id: requiredUUID("Product"),
  }),
});

const getAllProductsQueryShape = {
  ...getBaseQuerySchema(productSortableFields, "createdAt"),
  categoryId: preprocessNullString(requiredUUID("Category").optional()),
  brandId: preprocessNullString(
    requiredUUID("Brand").optional().nullable(),
  ),
  status: preprocessNullString(
    optionalEnumString(productStatusEnum.enumValues, "Status"),
  ),
  isFeatured: enumStrBoolean("isFeatured"),
  hasVariants: enumStrBoolean("hasVariants"),
  inStock: enumStrBoolean("inStock"),
  minPrice: preprocessNullString(optionalNumber("Minimum price")),
  maxPrice: preprocessNullString(optionalNumber("Maximum price")),
  attributeValueIds: attributeValueIdsQuerySchema,
};

const getAllProductsSchema = z.object({
  query: z.object(getAllProductsQueryShape).refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.maxPrice >= data.minPrice,
    {
      message: "Maximum price cannot be less than minimum price",
      path: ["maxPrice"],
    },
  ),
});

const getAllActiveProductsSchema = z.object({
  query: z
    .object(getAllProductsQueryShape)
    .omit({ status: true })
    .refine(
      (data) =>
        data.minPrice === undefined ||
        data.maxPrice === undefined ||
        data.maxPrice >= data.minPrice,
      {
        message: "Maximum price cannot be less than minimum price",
        path: ["maxPrice"],
      },
    ),
});

// ==========================================
// Variant Validations
// ==========================================

const createVariantSchema = z.object({
  params: z.object({
    productId: requiredUUID("Product"),
  }),
  body: z
    .object({
      sku: requiredString("SKU").max(100, {
        message: "SKU cannot exceed 100 characters",
      }),
      barcode: requiredString("Barcode")
        .max(100, { message: "Barcode cannot exceed 100 characters" })
        .optional()
        .nullable(),
      title: requiredString("Variant title")
        .max(255, { message: "Variant title cannot exceed 255 characters" })
        .optional()
        .nullable(),
      price: positiveNumber("Price"),
      originalPrice: positiveNumber("Original price").optional().nullable(),
      costPrice: nonNegativeNumber("Cost price"),
      stockQuantity: nonNegativeInt("Stock quantity").optional().default(0),
      lowStockThreshold: nonNegativeInt("Low stock threshold")
        .optional()
        .default(5),
      weightGrams: nonNegativeInt("Weight (grams)").optional().default(0),
      isDefault: requiredStrBoolean("isDefault").optional().default(false),
      isActive: requiredStrBoolean("isActive").optional().default(true),
      displayOrder: smallintField("Display order").optional().default(0),
      attributeValueIds: z
        .array(requiredUUID("Attribute value"))
        .optional()
        .default([]),
    })
    .refine(
      (data) =>
        data.originalPrice === undefined ||
        data.originalPrice === null ||
        data.originalPrice >= data.price,
      {
        message: "Original price cannot be less than selling price",
        path: ["originalPrice"],
      },
    ),
});

const getProductVariantsSchema = z.object({
  params: z.object({
    productId: requiredUUID("Product"),
  }),
  query: z.object({
    isActive: enumStrBoolean("isActive"),
  }),
});

const updateVariantByIdSchema = z.object({
  params: z.object({
    productId: requiredUUID("Product"),
    variantId: requiredUUID("Variant"),
  }),
  body: z
    .object({
      sku: requiredString("SKU")
        .max(100, { message: "SKU cannot exceed 100 characters" })
        .optional(),
      barcode: requiredString("Barcode")
        .max(100, { message: "Barcode cannot exceed 100 characters" })
        .optional()
        .nullable(),
      title: requiredString("Variant title")
        .max(255, { message: "Variant title cannot exceed 255 characters" })
        .optional()
        .nullable(),
      price: positiveNumber("Price").optional(),
      originalPrice: positiveNumber("Original price").optional().nullable(),
      costPrice: nonNegativeNumber("Cost price").optional(),
      stockQuantity: nonNegativeInt("Stock quantity").optional(),
      lowStockThreshold: nonNegativeInt("Low stock threshold").optional(),
      weightGrams: nonNegativeInt("Weight (grams)").optional(),
      isDefault: requiredStrBoolean("isDefault").optional(),
      isActive: requiredStrBoolean("isActive").optional(),
      displayOrder: smallintField("Display order").optional(),
      attributeValueIds: z.array(requiredUUID("Attribute value")).optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: "At least one field must be provided to update",
    })
    .refine(
      (data) =>
        data.price === undefined ||
        data.originalPrice === undefined ||
        data.originalPrice === null ||
        data.originalPrice >= data.price,
      {
        message: "Original price cannot be less than selling price",
        path: ["originalPrice"],
      },
    ),
});

const variantParamsSchema = z.object({
  params: z.object({
    productId: requiredUUID("Product"),
    variantId: requiredUUID("Variant"),
  }),
});

// ==========================================
// Product Image Validations
// ==========================================

const uploadProductImagesSchema = z.object({
  params: z.object({
    productId: requiredUUID("Product"),
  }),
  body: z.object({
    variantId: preprocessNullString(
      requiredUUID("Variant").optional().nullable(),
    ),
    altText: preprocessNullString(
      requiredString("Alt text")
        .max(255, { message: "Alt text cannot exceed 255 characters" })
        .optional()
        .nullable(),
    ),
    isPrimary: requiredStrBoolean("isPrimary").optional().default(false),
    displayOrder: preprocessNullString(
      smallintField("Display order").optional().default(0),
    ),
  }),
});

const updateProductImageSchema = z.object({
  params: z.object({
    productId: requiredUUID("Product"),
    imageId: requiredUUID("Image"),
  }),
  body: z
    .object({
      variantId: preprocessNullString(
        requiredUUID("Variant").optional().nullable(),
      ),
      altText: preprocessNullString(
        requiredString("Alt text")
          .max(255, { message: "Alt text cannot exceed 255 characters" })
          .optional()
          .nullable(),
      ),
      isPrimary: requiredStrBoolean("isPrimary").optional(),
      displayOrder: preprocessNullString(smallintField("Display order").optional()),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: "At least one field must be provided to update",
    }),
});

const deleteProductImageSchema = z.object({
  params: z.object({
    productId: requiredUUID("Product"),
    imageId: requiredUUID("Image"),
  }),
});

export const productValidations = {
  createProductSchema,
  updateProductByIdSchema,
  getProductByIdSchema,
  getProductBySlugSchema,
  deleteProductByIdSchema,
  updateProductStatusSchema,
  toggleProductFeaturedSchema,
  getAllProductsSchema,
  getAllActiveProductsSchema,
  createVariantSchema,
  getProductVariantsSchema,
  updateVariantByIdSchema,
  variantParamsSchema,
  uploadProductImagesSchema,
  updateProductImageSchema,
  deleteProductImageSchema,
};

export type TCreateProductPayload = z.infer<
  typeof createProductSchema.shape.body
>;
export type TUpdateProductPayload = z.infer<
  typeof updateProductByIdSchema.shape.body
>;
export type TGetAllProductsQuery = z.infer<
  typeof getAllProductsSchema.shape.query
>;
export type TGetAllActiveProductsQuery = z.infer<
  typeof getAllActiveProductsSchema.shape.query
>;
export type TUpdateProductStatusPayload = z.infer<
  typeof updateProductStatusSchema.shape.body
>;

export type TCreateVariantPayload = z.infer<
  typeof createVariantSchema.shape.body
>;
export type TUpdateVariantPayload = z.infer<
  typeof updateVariantByIdSchema.shape.body
>;
export type TGetProductVariantsQuery = z.infer<
  typeof getProductVariantsSchema.shape.query
>;

export type TUploadProductImagesPayload = z.infer<
  typeof uploadProductImagesSchema.shape.body
>;
export type TUpdateProductImagePayload = z.infer<
  typeof updateProductImageSchema.shape.body
>;
