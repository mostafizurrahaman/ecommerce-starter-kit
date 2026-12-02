import {
  categoryDefaultSortableField,
  categorySortableFields,
  SortOrder,
  sortOrderValues,
} from "@/app/constants";
import { categoryStatusEnum } from "@/app/db/schemas";
import {
  enumStrBoolean,
  enumString,
  getBaseQuerySchema,
  optionalEnumString,
  optionalNumber,
  optionalString,
  positiveNumber,
  preprocessNullString,
  requiredNumber,
  requiredStrBoolean,
  requiredString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";
import z from "zod";

const createCategory = z.object({
  body: z.object({
    parentId: preprocessNullString(
      requiredUUID("Parent category ID").nullable().optional(),
    ),
    title: preprocessNullString(requiredString("Title")),
    slug: preprocessNullString(
      requiredString("slug")
        .min(3, {
          error: "Slug min length must be 3.",
        })
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
          error: "Invalid slug",
        }),
    ),
    description: preprocessNullString(optionalString("Description").nullable()),
    imageAltText: preprocessNullString(optionalString("Image alt text")),
    displayOrder: requiredNumber("Display order")
      .int({
        error: "Display order must be an integer.",
      })
      .min(1, {
        error: "Minimum display order must be 1.",
      }),
    isFeatured: requiredStrBoolean("isFeatured").optional().default(false),
    isShowNav: requiredStrBoolean("isShowNav").optional().default(false),
    metaTitle: preprocessNullString(optionalString("Meta title").nullable()),
    metaDescription: preprocessNullString(
      optionalString("Meta description").nullable(),
    ),
  }),
});

const updatedCategoryByID = z.object({
  params: z.object({
    id: requiredUUID("Category ID"),
  }),
  body: z.object({
    parentId: preprocessNullString(
      requiredUUID("Parent category ID").nullable().optional(),
    ),
    title: preprocessNullString(optionalString("Title")),
    slug: preprocessNullString(
      requiredString("slug")
        .min(3, {
          error: "Slug min length must be 3.",
        })
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
          error: "Invalid slug",
        })
        .optional(),
    ),
    description: preprocessNullString(optionalString("Description").nullable()),
    imageAltText: preprocessNullString(
      optionalString("Image alt text").nullable(),
    ).nullable(),
    displayOrder: requiredNumber("Display order")
      .int({
        error: "Display order must be an integer.",
      })
      .min(1, {
        error: "Minimum display order must be 1.",
      })
      .optional(),
    isFeatured: requiredStrBoolean("isFeatured").optional().default(false),
    isShowNav: requiredStrBoolean("isShowNav").optional().default(false),
    metaTitle: preprocessNullString(optionalString("Meta title").nullable()),
    metaDescription: preprocessNullString(
      optionalString("Meta description").nullable(),
    ),
  }),
});

const getCategoryByID = z.object({
  params: z.object({
    id: requiredUUID("Category ID"),
  }),
});

export const getCategoryBySlug = z.object({
  params: z.object({
    slug: preprocessNullString(
      requiredString("slug")
        .min(3, {
          error: "Slug min length must be 3.",
        })
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
          error: "Invalid slug",
        }),
    ),
  }),
});

const getAllCategories = z.object({
  query: z.object({
    ...getBaseQuerySchema(
      categorySortableFields,
      categoryDefaultSortableField,
      10,
    ),
    // Filterable fields:
    parentId: requiredUUID("Parent ID").optional(),
    depth: positiveNumber("Depth").optional(),
    isFeatured: enumStrBoolean("isFeatured"),
    isShowNav: enumStrBoolean("isFeatured"),
    status: optionalEnumString(categoryStatusEnum.enumValues, "Status"),
  }),
});

const getAllActiveCategories = z.object({
  query: getAllCategories.shape.query.omit({
    status: true,
  }),
});

const toggleFeatured = z.object({
  params: z.object({
    id: requiredUUID("Category ID"),
  }),
});

const toggleShowNavbar = z.object({
  params: z.object({
    id: requiredUUID("Category ID"),
  }),
});

const updateCategoryStatusById = z.object({
  params: z.object({
    id: requiredUUID("Category ID"),
  }),
  body: z.object({
    status: enumString(categoryStatusEnum.enumValues),
  }),
});

export const CategoryValidations = {
  createCategory,
  updatedCategoryByID,
  getCategoryByID,
  getCategoryBySlug,
  getAllCategories,
  getAllActiveCategories,
  toggleFeatured,
  toggleShowNavbar,
  updateCategoryStatusById,
};

export type TCreateCategoryPayload = z.infer<typeof createCategory.shape.body>;

export type TUpdateCategoryPayload = z.infer<
  typeof updatedCategoryByID.shape.body
>;

export type TGetAllCategoryQueryType = z.infer<
  typeof getAllCategories.shape.query
>;
export type TGetAllActiveCategoryQueryType = z.infer<
  typeof getAllActiveCategories.shape.query
>;

export type TUpdateCategoryStatusPayload = z.infer<
  typeof updateCategoryStatusById.shape.body
>;
