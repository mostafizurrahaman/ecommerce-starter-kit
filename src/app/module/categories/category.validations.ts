import {
  optionalString,
  preprocessNullString,
  requiredNumber,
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

export const CategoryValidations = {
  createCategory,
  updatedCategoryByID,
  getCategoryByID,
};

export type TCreateCategoryPayload = z.infer<typeof createCategory.shape.body>;

export type TUpdateCategoryPayload = z.infer<
  typeof updatedCategoryByID.shape.body
>;
