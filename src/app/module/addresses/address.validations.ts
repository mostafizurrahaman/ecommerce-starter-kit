import z from "zod";
import { addressSortableFields, bdPhoneRegex } from "@/app/constants";
import {
  getBaseQuerySchema,
  optionalString,
  preprocessNullString,
  requiredString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

const postalCodeSchema = requiredString("Postal code").regex(/^\d{4}$/, {
  message: "Postal code must be a valid 4-digit code (e.g. 1205)",
});

const phoneSchema = requiredString("Phone number").regex(bdPhoneRegex, {
  message: "Provide a valid Bangladeshi phone number (e.g. 8801XXXXXXXXX)",
});

const createAddressSchema = z.object({
  body: z.object({
    phoneNumber: phoneSchema,
    addressLine1: requiredString("Address line 1").max(500, {
      message: "Address line 1 cannot exceed 500 characters",
    }),
    addressLine2: preprocessNullString(
      requiredString("Address line 2")
        .max(500, { message: "Address line 2 cannot exceed 500 characters" })
        .optional()
        .nullable(),
    ),
    postalCode: postalCodeSchema,
    city: requiredString("City").max(50, {
      message: "City cannot exceed 50 characters",
    }),
    state: requiredString("State").max(50, {
      message: "State cannot exceed 50 characters",
    }),
    country: requiredString("Country")
      .max(50, { message: "Country cannot exceed 50 characters" })
      .optional()
      .default("bangladesh"),
  }),
});

const updateAddressByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Address"),
  }),
  body: z
    .object({
      phoneNumber: phoneSchema.optional(),
      addressLine1: requiredString("Address line 1")
        .max(500, { message: "Address line 1 cannot exceed 500 characters" })
        .optional(),
      addressLine2: preprocessNullString(
        requiredString("Address line 2")
          .max(500, { message: "Address line 2 cannot exceed 500 characters" })
          .optional()
          .nullable(),
      ),
      postalCode: postalCodeSchema.optional(),
      city: requiredString("City")
        .max(50, { message: "City cannot exceed 50 characters" })
        .optional(),
      state: requiredString("State")
        .max(50, { message: "State cannot exceed 50 characters" })
        .optional(),
      country: requiredString("Country")
        .max(50, { message: "Country cannot exceed 50 characters" })
        .optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: "At least one field must be provided to update",
    }),
});

const addressIdParamsSchema = z.object({
  params: z.object({
    id: requiredUUID("Address"),
  }),
});

const getMyAddressesSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(addressSortableFields, "city"),
    city: optionalString("City"),
    state: optionalString("State"),
  }),
});

const getAllAddressesAdminSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(addressSortableFields, "city"),
    userId: preprocessNullString(requiredUUID("User").optional()),
    city: optionalString("City"),
    state: optionalString("State"),
  }),
});

export const addressValidations = {
  createAddressSchema,
  updateAddressByIdSchema,
  addressIdParamsSchema,
  getMyAddressesSchema,
  getAllAddressesAdminSchema,
};

export type TCreateAddressPayload = z.infer<
  typeof createAddressSchema.shape.body
>;
export type TUpdateAddressPayload = z.infer<
  typeof updateAddressByIdSchema.shape.body
>;
export type TGetMyAddressesQuery = z.infer<
  typeof getMyAddressesSchema.shape.query
>;
export type TGetAllAddressesAdminQuery = z.infer<
  typeof getAllAddressesAdminSchema.shape.query
>;
