import { optionalString, requiredNumber, requiredString } from "@/app/utils";
import z from "zod";

const createCategory = z.object({
  body: z.object({
    parentId: requiredString("Parent category ID")
      .uuid("Invalid parent category ID")
      .nullable()
      .optional(),
    title: requiredString("Title"),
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

export const CategoryValidations = {
  createCategory,
};

export type TCreateCategoryPayload = z.infer<typeof createCategory.shape.body>;
