import z from "zod";
import { bdPhoneRegex } from "@/app/constants";
import {
  positiveInt,
  preprocessNullString,
  requiredString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

const addCartItemSchema = z.object({
  body: z.object({
    variantId: requiredUUID("Variant"),
    quantity: positiveInt("Quantity")
      .max(100, { message: "Quantity cannot exceed 100 per request" })
      .optional()
      .default(1),
  }),
});

const updateCartItemSchema = z.object({
  params: z.object({
    itemId: requiredUUID("Cart item"),
  }),
  body: z.object({
    quantity: positiveInt("Quantity").max(1000, {
      message: "Quantity cannot exceed 1000",
    }),
  }),
});

const deleteCartItemSchema = z.object({
  params: z.object({
    itemId: requiredUUID("Cart item"),
  }),
});

const applyCartCouponSchema = z.object({
  body: z.object({
    code: requiredString("Coupon code")
      .max(50, { message: "Coupon code cannot exceed 50 characters" })
      .transform((val) => val.toUpperCase()),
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

const mergeGuestCartSchema = z.object({
  body: z
    .object({
      sessionToken: requiredString("Session token")
        .max(255, { message: "Session token cannot exceed 255 characters" })
        .optional(),
    })
    .optional(),
});

export const cartValidations = {
  addCartItemSchema,
  updateCartItemSchema,
  deleteCartItemSchema,
  applyCartCouponSchema,
  mergeGuestCartSchema,
};

export type TAddCartItemPayload = z.infer<
  typeof addCartItemSchema.shape.body
>;
export type TUpdateCartItemPayload = z.infer<
  typeof updateCartItemSchema.shape.body
>;
export type TApplyCartCouponPayload = z.infer<
  typeof applyCartCouponSchema.shape.body
>;
export type TMergeGuestCartPayload = z.infer<
  typeof mergeGuestCartSchema.shape.body
>;
