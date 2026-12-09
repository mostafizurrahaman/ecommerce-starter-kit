import z from "zod";
import {
  bdPhoneRegex,
  couponLifecycleStatuses,
  couponSortableFields,
} from "@/app/constants";
import { discountTypeEnum } from "@/app/db/schemas";
import {
  enumStrBoolean,
  enumString,
  getBaseQuerySchema,
  integerNumber,
  optionalEnumString,
  positiveNumber,
  preprocessNullString,
  requiredNumber,
  requiredStrBoolean,
  requiredString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

const couponCodeRegex = /^[A-Za-z0-9_-]+$/;

const nonNegativeInt = (fieldName: string) =>
  integerNumber(fieldName).min(0, {
    message: `${fieldName} cannot be negative`,
  });

const nonNegativeNumber = (fieldName: string) =>
  requiredNumber(fieldName).min(0, {
    message: `${fieldName} cannot be negative`,
  });

const optionalNullableTimestamp = (fieldName: string) =>
  z.preprocess(
    (val) => (val === "null" || val === "" ? null : val),
    z
      .union([z.date(), z.string().trim().min(1)])
      .transform((val, ctx) => {
        const parsed = val instanceof Date ? val : new Date(val);
        if (Number.isNaN(parsed.getTime())) {
          ctx.addIssue({
            code: "custom",
            message: `${fieldName} must be a valid date/time`,
          });
          return z.NEVER;
        }
        return parsed;
      })
      .optional()
      .nullable(),
  );

// ==========================================
// Coupon Validations
// ==========================================

const createCouponSchema = z.object({
  body: z
    .object({
      code: requiredString("Coupon code")
        .min(3, { message: "Coupon code must be at least 3 characters" })
        .max(50, { message: "Coupon code cannot exceed 50 characters" })
        .regex(couponCodeRegex, {
          message:
            "Coupon code may only contain letters, numbers, hyphens, and underscores",
        })
        .transform((val) => val.toUpperCase()),
      discountType: enumString(discountTypeEnum.enumValues, "Discount type"),
      discountValue: positiveNumber("Discount value"),
      maxDiscountAmount: nonNegativeNumber("Max discount amount").optional(),
      minOrderAmount: nonNegativeNumber("Minimum order amount")
        .optional()
        .default(0),
      startsAt: optionalNullableTimestamp("Starts at"),
      expiresAt: optionalNullableTimestamp("Expires at"),
      usageLimit: nonNegativeInt("Usage limit").optional().default(0),
      perUserLimit: nonNegativeInt("Per-user limit").optional().default(0),
      isActive: requiredStrBoolean("isActive").optional().default(true),
    })
    .superRefine((data, ctx) => {
      if (data.discountType === "PERCENTAGE") {
        if (data.discountValue > 100) {
          ctx.addIssue({
            code: "custom",
            path: ["discountValue"],
            message: "Percentage discount value cannot exceed 100",
          });
        }
        if (
          data.maxDiscountAmount === undefined ||
          data.maxDiscountAmount <= 0
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["maxDiscountAmount"],
            message:
              "Max discount amount must be greater than 0 for PERCENTAGE coupons",
          });
        }
      }

      if (data.startsAt && data.expiresAt && data.expiresAt <= data.startsAt) {
        ctx.addIssue({
          code: "custom",
          path: ["expiresAt"],
          message: "Expires at must be after starts at",
        });
      }

      if (data.expiresAt && data.expiresAt <= new Date()) {
        ctx.addIssue({
          code: "custom",
          path: ["expiresAt"],
          message: "Expires at must be in the future",
        });
      }
    }),
});

const updateCouponByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Coupon"),
  }),
  body: z
    .object({
      code: requiredString("Coupon code")
        .min(3, { message: "Coupon code must be at least 3 characters" })
        .max(50, { message: "Coupon code cannot exceed 50 characters" })
        .regex(couponCodeRegex, {
          message:
            "Coupon code may only contain letters, numbers, hyphens, and underscores",
        })
        .transform((val) => val.toUpperCase())
        .optional(),
      discountType: optionalEnumString(
        discountTypeEnum.enumValues,
        "Discount type",
      ),
      discountValue: positiveNumber("Discount value").optional(),
      maxDiscountAmount: nonNegativeNumber("Max discount amount").optional(),
      minOrderAmount: nonNegativeNumber("Minimum order amount").optional(),
      startsAt: optionalNullableTimestamp("Starts at"),
      expiresAt: optionalNullableTimestamp("Expires at"),
      usageLimit: nonNegativeInt("Usage limit").optional(),
      perUserLimit: nonNegativeInt("Per-user limit").optional(),
      isActive: requiredStrBoolean("isActive").optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: "At least one field must be provided to update",
    }),
});

const getCouponByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Coupon"),
  }),
});

const deleteCouponByIdSchema = z.object({
  params: z.object({
    id: requiredUUID("Coupon"),
  }),
});

const updateCouponStatusSchema = z.object({
  params: z.object({
    id: requiredUUID("Coupon"),
  }),
  body: z.object({
    isActive: requiredStrBoolean("isActive"),
  }),
});

const getAllCouponsSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(couponSortableFields, "createdAt"),
    discountType: preprocessNullString(
      optionalEnumString(discountTypeEnum.enumValues, "Discount type"),
    ),
    isActive: enumStrBoolean("isActive"),
    lifecycleStatus: preprocessNullString(
      optionalEnumString(couponLifecycleStatuses, "Lifecycle status"),
    ),
  }),
});

const getCouponUsagesSchema = z.object({
  params: z.object({
    id: requiredUUID("Coupon"),
  }),
  query: z.object({
    ...getBaseQuerySchema(["usedAt", "discountAmount"], "usedAt"),
  }),
});

const validateCouponSchema = z.object({
  body: z.object({
    code: requiredString("Coupon code")
      .max(50, { message: "Coupon code cannot exceed 50 characters" })
      .transform((val) => val.toUpperCase()),
    subtotal: positiveNumber("Order subtotal"),
    guestPhone: preprocessNullString(
      requiredString("Guest phone")
        .regex(bdPhoneRegex, {
          message:
            "Provide a valid Bangladeshi phone number (e.g. 8801XXXXXXXXX)",
        })
        .optional()
        .nullable(),
    ),
  }),
});

export const couponValidations = {
  createCouponSchema,
  updateCouponByIdSchema,
  getCouponByIdSchema,
  deleteCouponByIdSchema,
  updateCouponStatusSchema,
  getAllCouponsSchema,
  getCouponUsagesSchema,
  validateCouponSchema,
};

export type TCreateCouponPayload = z.infer<
  typeof createCouponSchema.shape.body
>;
export type TUpdateCouponPayload = z.infer<
  typeof updateCouponByIdSchema.shape.body
>;
export type TGetAllCouponsQuery = z.infer<
  typeof getAllCouponsSchema.shape.query
>;
export type TGetCouponUsagesQuery = z.infer<
  typeof getCouponUsagesSchema.shape.query
>;
export type TUpdateCouponStatusPayload = z.infer<
  typeof updateCouponStatusSchema.shape.body
>;
export type TValidateCouponPayload = z.infer<
  typeof validateCouponSchema.shape.body
>;
