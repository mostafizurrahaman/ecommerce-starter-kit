import { optionalString, requiredNumber, requiredString } from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";
import z from "zod";

const createCategory = z.object({
  body: z.object({
    parentId: z.preprocess(
      (val) => (val === "null" || val === "" ? null : val),
      requiredUUID("Parent category ID").nullable().optional(),
    ),
    title: requiredString("Title"),
    slug: requiredString("slug")
      .min(3, {
        error: "Slug min length must be 3.",
      })
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        error: "Invalid slug",
      }),
    description: optionalString("Description").nullable(),
    imageAltText: optionalString("Image alt text"),
    displayOrder: requiredNumber("Display order")
      .int({
        error: "Display order must be an integer.",
      })
      .min(1, {
        error: "Minimum display order must be 1.",
      }),
    metaTitle: optionalString("Meta title").nullable(),
    metaDescription: optionalString("Meta description").nullable(),
  }),
});

const updatedCategoryByID = z.object({
  params: z.object({
    id: requiredUUID("Category ID"),
  }),
  body: z.object({
    parentId: z.preprocess(
      (val) => (val === "null" || val === "" ? null : val),
      requiredUUID("Parent category ID").nullable().optional(),
    ),
    title: optionalString("Title"),
    slug: requiredString("slug")
      .min(3, {
        error: "Slug min length must be 3.",
      })
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        error: "Invalid slug",
      })
      .optional(),
    description: optionalString("Description").nullable(),
    imageAltText: optionalString("Image alt text").nullable(),
    displayOrder: requiredNumber("Display order")
      .int({
        error: "Display order must be an integer.",
      })
      .min(1, {
        error: "Minimum display order must be 1.",
      })
      .optional(),
    metaTitle: optionalString("Meta title").nullable(),
    metaDescription: optionalString("Meta description").nullable(),
  }),
});

export const CategoryValidations = {
  createCategory,
};

export type TCreateCategoryPayload = z.infer<typeof createCategory.shape.body>;

export type TUpdateCategoryPayload = z.infer<
  typeof updatedCategoryByID.shape.body
>;
//
