import z from "zod";
import {
  enumString,
  getBaseQuerySchema,
  optionalEnumString,
  optionalString,
  positiveNumber,
  preprocessNullString,
  requiredString,
} from "../../utils";
import { displayAttributeTypes } from "../../db/schemas";
import { requiredUUID } from "../../utils/zod/uuid";

const createAttribute = z.object({
  body: z.object({
    name: requiredString("Name"),
    displayType: enumString(displayAttributeTypes, "Display Order"),
    sortOrder: positiveNumber("Sort order"),
  }),
});

const updateAttributeByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Attribute ID"),
  }),
  body: z.object({
    name: optionalString("Name"),
    displayType: optionalEnumString(displayAttributeTypes, "Display Order"),
    sortOrder: positiveNumber("Sort order").optional(),
  }),
});

const getAttributeByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Attribute ID"),
  }),
});

const getAllAttributeSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(
      ["name", "sortOrder", "createdAt", "updatedAt"],
      "createdAt",
    ),
    attributeId: preprocessNullString(requiredUUID("Attribute ID").optional()),
  }),
});

export const attributeValidations = {
  createAttribute,
  updateAttributeByIdSchema,
  getAttributeByIdSchema,
  getAllAttributeSchema,
};

export type TCreateAttributePayloadType = z.infer<
  typeof createAttribute.shape.body
>;
export type TUpdateAttributePayloadType = z.infer<
  typeof updateAttributeByIdSchema.shape.body
>;
export type TGetAttributeByID = z.infer<
  typeof getAttributeByIdSchema.shape.params
>;
export type TGetAllAttributeQuery = z.infer<
  typeof getAllAttributeSchema.shape.query
>;
