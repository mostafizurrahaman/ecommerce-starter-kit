import { brandSortableFields } from "@/app/constants";
import { brandStatusEnum } from "@/app/db/schemas";
import {
  enumStrBoolean,
  getBaseQuerySchema,
  metaBaseQuery,
  optionalEnumString,
  optionalString,
  positiveNumber,
  preprocessNullString,
  requiredStrBoolean,
  requiredString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";
import z from "zod";

const createBrandSchema = z.object({
  body: z.object({
    name: preprocessNullString(requiredString("name")),
    description: preprocessNullString(optionalString("description")),
    isFeatured: preprocessNullString(
      requiredStrBoolean("Is featured").optional(),
    ),
    displayOrder: preprocessNullString(
      positiveNumber("Display Order").optional().default(1),
    ),
    ...metaBaseQuery,
  }),
});

const updateBrandSchemaByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Brand ID"),
  }),
  body: z.object({
    name: preprocessNullString(optionalString("name")),
    description: preprocessNullString(optionalString("description")),
    displayOrder: preprocessNullString(
      positiveNumber("Display Order").optional(),
    ),
    ...metaBaseQuery,
  }),
});

const getBrandByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Brand ID"),
  }),
});

const getAllBrandsSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(brandSortableFields, "createdAt"),
    brandId: preprocessNullString(requiredUUID("Brand ID").optional()),
    isFeatured: enumStrBoolean("isFeatured"),
    status: optionalEnumString(brandStatusEnum.enumValues, "Status"),
  }),
});

export const getAllActiveBrandSchema = z.object({
  query: getAllBrandsSchema.shape.query.omit({
    status: true,
  }),
});

export const toggleFeaturedSchema = z.object({
  params: z.object({
    id: requiredUUID("Brand ID"),
  }),
});

export const updateBrandStatusSchemaByID = z.object({
  params: z.object({
    id: requiredUUID("Brand ID"),
  }),
  body: z.object({
    status: optionalEnumString(brandStatusEnum.enumValues, "Status"),
  }),
});

export const brandValidations = {
  createBrandSchema,
  updateBrandSchemaByIdSchema,
  getBrandByIdSchema,
  getAllBrandsSchema,
  getAllActiveBrandSchema,
  updateBrandStatusSchemaByID,
  toggleFeaturedSchema,
};
