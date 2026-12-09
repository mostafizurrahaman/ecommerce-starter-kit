import z from "zod";
import { bdPhoneRegex, userSortableFields } from "@/app/constants";
import { UserRoleEnum, UserStatus } from "@/app/db/schemas";
import {
  enumString,
  getBaseQuerySchema,
  optionalString,
  preprocessNullString,
  requiredStrBoolean,
  requiredString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

const phoneSchema = requiredString("Phone number").regex(bdPhoneRegex, {
  message: "Provide a valid Bangladeshi phone number (e.g. 8801XXXXXXXXX)",
});

const updateMyProfileSchema = z.object({
  body: z
    .object({
      name: requiredString("Name")
        .max(255, { message: "Name cannot exceed 255 characters" })
        .optional(),
      phone: phoneSchema.optional(),
      isTwoFactorEnabled: requiredStrBoolean("isTwoFactorEnabled").optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: "At least one field must be provided to update",
    }),
});

const deactivateMyAccountSchema = z.object({
  body: z
    .object({
      deletionReason: preprocessNullString(
        optionalString("Deletion reason").max(255, {
          message: "Deletion reason cannot exceed 255 characters",
        }),
      ),
    })
    .optional()
    .default({}),
});

const getAllUsersSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(userSortableFields, "createdAt"),
    role: enumString(UserRoleEnum.enumValues, "Role").optional(),
    status: enumString(UserStatus.enumValues, "Status").optional(),
    isOtpVerified: requiredStrBoolean("isOtpVerified").optional(),
  }),
});

const userIdParamsSchema = z.object({
  params: z.object({
    id: requiredUUID("User"),
  }),
});

const updateUserStatusSchema = z.object({
  params: z.object({
    id: requiredUUID("User"),
  }),
  body: z
    .object({
      status: enumString(UserStatus.enumValues, "Status"),
      blockedReason: preprocessNullString(
        optionalString("Blocked reason").max(255, {
          message: "Blocked reason cannot exceed 255 characters",
        }),
      ),
      deletionReason: preprocessNullString(
        optionalString("Deletion reason").max(255, {
          message: "Deletion reason cannot exceed 255 characters",
        }),
      ),
    })
    .refine(
      (data) => {
        if (data.status === "blocked") {
          return Boolean(data.blockedReason?.trim());
        }
        return true;
      },
      {
        message: "Blocked reason is required when blocking a user",
        path: ["blockedReason"],
      },
    ),
});

const updateUserRoleSchema = z.object({
  params: z.object({
    id: requiredUUID("User"),
  }),
  body: z.object({
    role: enumString(UserRoleEnum.enumValues, "Role"),
  }),
});

export const userValidations = {
  updateMyProfileSchema,
  deactivateMyAccountSchema,
  getAllUsersSchema,
  userIdParamsSchema,
  updateUserStatusSchema,
  updateUserRoleSchema,
};

export type TUpdateMyProfilePayload = z.infer<
  typeof updateMyProfileSchema.shape.body
>;
export type TDeactivateMyAccountPayload = z.infer<
  typeof deactivateMyAccountSchema.shape.body
>;
export type TGetAllUsersQuery = z.infer<typeof getAllUsersSchema.shape.query>;
export type TUpdateUserStatusPayload = z.infer<
  typeof updateUserStatusSchema.shape.body
>;
export type TUpdateUserRolePayload = z.infer<
  typeof updateUserRoleSchema.shape.body
>;
