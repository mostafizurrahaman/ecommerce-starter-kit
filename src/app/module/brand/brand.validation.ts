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
    displayOrder: preprocessNullString(
      positiveNumber("Display Order").optional().default(1),
    ),
    imageAltText: preprocessNullString(optionalString("Image alt text")),
    ...metaBaseQuery,
  }),
});

const updateBrandSchemaByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Brand ID"),
  }),
  body: z.object({
    name: preprocessNullString(optionalString("name")),
    description: preprocessNullString(optionalString("description").nullable()),
    displayOrder: preprocessNullString(
      positiveNumber("Display Order").optional(),
    ),
    imageAltText: preprocessNullString(
      optionalString("Image alt text").nullable(),
    ),
    ...metaBaseQuery,
  }),
});

const getBrandByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Brand ID"),
  }),
});

const getBrandBySlugSchema = z.object({
  params: z.object({
    slug: requiredString("Brand slug"),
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

export const deleteBrandByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Brand ID"),
  }),
});

export const brandValidations = {
  createBrandSchema,
  updateBrandSchemaByIdSchema,
  getBrandByIdSchema,
  getBrandBySlugSchema,
  getAllBrandsSchema,
  getAllActiveBrandSchema,
  updateBrandStatusSchemaByID,
  toggleFeaturedSchema,
  deleteBrandByIdSchema,
};

export type TCreateBrandPayloadType = z.infer<
  typeof createBrandSchema.shape.body
>;

export type TUpdateBrandPayloadType = z.infer<
  typeof updateBrandSchemaByIdSchema.shape.body
>;

export type TGetAllBrandQueryType = z.infer<
  typeof getAllBrandsSchema.shape.query
>;

export type TGetAllActiveBrandQueryType = z.infer<
  typeof getAllActiveBrandSchema.shape.query
>;

export type TGetBrandByIdQueryType = z.infer<
  typeof getBrandByIdSchema.shape.params
>;

export type TUpdateStatusPayloadType = z.infer<
  typeof updateBrandStatusSchemaByID.shape.body
>;
