import z from "zod";
import {
  attributeSortableFields,
  attributeValueSortableFields,
} from "@/app/constants";
import { displayAttributeTypes } from "@/app/db/schemas";
import {
  enumStrBoolean,
  enumString,
  getBaseQuerySchema,
  integerNumber,
  optionalEnumString,
  preprocessNullString,
  requiredStrBoolean,
  requiredString,
  urlString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

const hexColorRegex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;

const smallintField = (fieldName: string) =>
  integerNumber(fieldName)
    .min(0, { message: `${fieldName} cannot be negative` })
    .max(32767, { message: `${fieldName} cannot exceed 32767` });

// ==========================================
// Attribute Validations
// ==========================================

const createAttributeSchema = z.object({
  body: z.object({
    name: requiredString("Name").max(100, {
      message: "Name cannot exceed 100 characters",
    }),
    displayType: enumString(displayAttributeTypes, "Display type"),
    sortOrder: smallintField("Sort order").optional().default(0),
  }),
});

const updateAttributeByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Attribute"),
  }),
  body: z
    .object({
      name: requiredString("Name")
        .max(100, { message: "Name cannot exceed 100 characters" })
        .optional(),
      displayType: optionalEnumString(displayAttributeTypes, "Display type"),
      sortOrder: smallintField("Sort order").optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: "At least one field must be provided to update",
    }),
});

const getAttributeByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Attribute"),
  }),
});

const getAttributeBySlugSchema = z.object({
  params: z.object({
    slug: requiredString("Attribute slug"),
  }),
});

const deleteAttributeByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Attribute"),
  }),
});

const getAllAttributesSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(attributeSortableFields, "createdAt"),
    attributeId: preprocessNullString(requiredUUID("Attribute").optional()),
    displayType: preprocessNullString(
      optionalEnumString(displayAttributeTypes, "Display type"),
    ),
    categoryId: preprocessNullString(requiredUUID("Category").optional()),
    includeValues: enumStrBoolean("includeValues"),
  }),
});

// ==========================================
// Attribute Value Validations
// ==========================================

const createAttributeValueSchema = z.object({
  params: z.object({
    attributeId: requiredUUID("Attribute"),
  }),
  body: z.object({
    value: preprocessNullString(
      requiredString("Value").max(100, {
        message: "Value cannot exceed 100 characters",
      }),
    ),
    colorHex: preprocessNullString(
      requiredString("Color hex")
        .regex(hexColorRegex, {
          message: "Color hex must be a valid hex color (e.g. #FF0000)",
        })
        .optional()
        .nullable(),
    ),
    imageUrl: preprocessNullString(
      urlString("Image URL").optional().nullable(),
    ),
    sortOrder: preprocessNullString(
      smallintField("Sort order").optional().default(0),
    ),
  }),
});

const getAttributeValuesByAttributeIdSchema = z.object({
  params: z.object({
    attributeId: requiredUUID("Attribute"),
  }),
  query: z.object({
    ...getBaseQuerySchema(attributeValueSortableFields, "sortOrder"),
    sortOrder: optionalEnumString(["asc", "desc"] as const, "Sort order").default(
      "asc",
    ),
  }),
});

const getAttributeValueByIdSchema = z.object({
  params: z.object({
    valueId: requiredUUID("Attribute value"),
  }),
});

const updateAttributeValueByIdSchema = z.object({
  params: z.object({
    valueId: requiredUUID("Attribute value"),
  }),
  body: z.object({
    value: preprocessNullString(
      requiredString("Value")
        .max(100, { message: "Value cannot exceed 100 characters" })
        .optional(),
    ),
    colorHex: preprocessNullString(
      requiredString("Color hex")
        .regex(hexColorRegex, {
          message: "Color hex must be a valid hex color (e.g. #FF0000)",
        })
        .optional()
        .nullable(),
    ),
    imageUrl: preprocessNullString(
      urlString("Image URL").optional().nullable(),
    ),
    sortOrder: preprocessNullString(smallintField("Sort order").optional()),
  }),
});

const deleteAttributeValueByIdSchema = z.object({
  params: z.object({
    valueId: requiredUUID("Attribute value"),
  }),
});

// ==========================================
// Category-Attribute Assignment Validations
// ==========================================

const assignAttributeToCategorySchema = z.object({
  params: z.object({
    attributeId: requiredUUID("Attribute"),
  }),
  body: z.object({
    categoryId: requiredUUID("Category"),
    isRequired: requiredStrBoolean("isRequired").optional().default(false),
    isFilterable: requiredStrBoolean("isFilterable").optional().default(true),
    displayOrder: smallintField("Display order").optional().default(0),
  }),
});

const getAttributesByCategoryIdSchema = z.object({
  params: z.object({
    categoryId: requiredUUID("Category"),
  }),
});

const updateCategoryAttributeSchema = z.object({
  params: z.object({
    attributeId: requiredUUID("Attribute"),
    categoryId: requiredUUID("Category"),
  }),
  body: z
    .object({
      isRequired: requiredStrBoolean("isRequired").optional(),
      isFilterable: requiredStrBoolean("isFilterable").optional(),
      displayOrder: smallintField("Display order").optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: "At least one field must be provided to update",
    }),
});

const removeAttributeFromCategorySchema = z.object({
  params: z.object({
    attributeId: requiredUUID("Attribute"),
    categoryId: requiredUUID("Category"),
  }),
});

export const attributeValidations = {
  createAttributeSchema,
  updateAttributeByIdSchema,
  getAttributeByIdSchema,
  getAttributeBySlugSchema,
  deleteAttributeByIdSchema,
  getAllAttributesSchema,
  createAttributeValueSchema,
  getAttributeValuesByAttributeIdSchema,
  getAttributeValueByIdSchema,
  updateAttributeValueByIdSchema,
  deleteAttributeValueByIdSchema,
  assignAttributeToCategorySchema,
  getAttributesByCategoryIdSchema,
  updateCategoryAttributeSchema,
  removeAttributeFromCategorySchema,
};

export type TCreateAttributePayload = z.infer<
  typeof createAttributeSchema.shape.body
>;
export type TUpdateAttributePayload = z.infer<
  typeof updateAttributeByIdSchema.shape.body
>;
export type TGetAllAttributeQuery = z.infer<
  typeof getAllAttributesSchema.shape.query
>;

export type TCreateAttributeValuePayload = z.infer<
  typeof createAttributeValueSchema.shape.body
>;
export type TUpdateAttributeValuePayload = z.infer<
  typeof updateAttributeValueByIdSchema.shape.body
>;
export type TGetAttributeValuesQuery = z.infer<
  typeof getAttributeValuesByAttributeIdSchema.shape.query
>;

export type TAssignAttributeToCategoryPayload = z.infer<
  typeof assignAttributeToCategorySchema.shape.body
>;
export type TUpdateCategoryAttributePayload = z.infer<
  typeof updateCategoryAttributeSchema.shape.body
>;
