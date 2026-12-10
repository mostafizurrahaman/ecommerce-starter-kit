import z from "zod";
import { bdPhoneRegex, orderSortableFields } from "@/app/constants";
import {
  orderStatusEnum,
  paymentMethodEnum,
  paymentStatusEnum,
} from "@/app/db/schemas";
import {
  enumString,
  getBaseQuerySchema,
  preprocessNullString,
  requiredEmail,
  requiredNumber,
  requiredString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

export const shippingZones = ["inside_dhaka", "outside_dhaka"] as const;
export type TShippingZone = (typeof shippingZones)[number];

const phoneSchema = requiredString("Phone number").regex(bdPhoneRegex, {
  message: "Provide a valid Bangladeshi phone number (e.g. 8801XXXXXXXXX)",
});

const orderItemInputSchema = z.object({
  variantId: requiredUUID("Variant"),
  quantity: requiredNumber("Quantity")
    .int({ message: "Quantity must be a whole number" })
    .min(1, { message: "Quantity must be at least 1" })
    .max(100, { message: "Quantity cannot exceed 100 per item" }),
});

const manualPaymentMethods = [
  "bkash_manual",
  "nagad_manual",
  "rocket_manual",
  "bank_transfer",
] as const;

const createOrderSchema = z.object({
  body: z
    .object({
      addressId: preprocessNullString(requiredUUID("Address").optional()),
      customerName: preprocessNullString(
        requiredString("Customer name").max(255, { message: "Customer name cannot exceed 255 characters" }).optional(),
      ),
      customerEmail: preprocessNullString(
        requiredEmail("Customer email")
          .max(255, { message: "Customer email cannot exceed 255 characters" })
          .optional(),
      ),
      customerPhone: preprocessNullString(phoneSchema.optional()),
      customerNote: preprocessNullString(
        requiredString("Order note")
          .max(1000, { message: "Order note cannot exceed 1000 characters" })
          .optional(),
      ),
      shippingAddress: preprocessNullString(
        requiredString("Shipping address").max(1000, { message: "Shipping address cannot exceed 1000 characters" }).optional(),
      ),
      shippingZone: enumString(shippingZones, "Shipping zone").optional(),
      couponCode: preprocessNullString(
        requiredString("Coupon code").max(50, { message: "Coupon code cannot exceed 50 characters" }).optional()
          .transform((v) => v?.trim().toUpperCase()),
      ),
      paymentMethod: enumString(paymentMethodEnum.enumValues, "Payment method"),
      manualTrxId: preprocessNullString(
        requiredString("Transaction ID").max(100, { message: "Transaction ID cannot exceed 100 characters" }).optional(),
      ),
      manualSenderNumber: preprocessNullString(phoneSchema.optional()),
      items: z
        .array(orderItemInputSchema)
        .min(1, { message: "At least one item is required when items are provided" })
        .max(50, { message: "Cannot exceed 50 distinct items in one order" })
        .optional(),
    })
    .refine(
      (data) => {
        if (
          manualPaymentMethods.includes(
            data.paymentMethod as (typeof manualPaymentMethods)[number],
          )
        ) {
          return Boolean(
            data.manualTrxId?.trim() && data.manualSenderNumber?.trim(),
          );
        }
        return true;
      },
      {
        message:
          "Transaction ID and sender number are required for manual payment methods",
        path: ["manualTrxId"],
      },
    ),
});

const orderIdParamsSchema = z.object({
  params: z.object({
    id: requiredUUID("Order"),
  }),
});

const trackOrderSchema = z.object({
  params: z.object({
    orderNumber: requiredString("Order number").max(50),
  }),
  query: z.object({
    phone: phoneSchema,
  }),
});

const getMyOrdersSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(orderSortableFields, "createdAt"),
    orderStatus: enumString(orderStatusEnum.enumValues, "Order status").optional(),
    paymentStatus: enumString(
      paymentStatusEnum.enumValues,
      "Payment status",
    ).optional(),
  }),
});

const getAllOrdersAdminSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(orderSortableFields, "createdAt"),
    userId: preprocessNullString(requiredUUID("User").optional()),
    orderStatus: enumString(orderStatusEnum.enumValues, "Order status").optional(),
    paymentStatus: enumString(
      paymentStatusEnum.enumValues,
      "Payment status",
    ).optional(),
    paymentMethod: enumString(
      paymentMethodEnum.enumValues,
      "Payment method",
    ).optional(),
  }),
});

const updateOrderStatusSchema = z.object({
  params: z.object({
    id: requiredUUID("Order"),
  }),
  body: z.object({
    orderStatus: enumString(orderStatusEnum.enumValues, "Order status"),
    note: preprocessNullString(
      requiredString("Note")
        .max(500, { message: "Note cannot exceed 500 characters" })
        .optional(),
    ),
  }),
});

const updatePaymentStatusSchema = z.object({
  params: z.object({
    id: requiredUUID("Order"),
  }),
  body: z.object({
    paymentStatus: enumString(paymentStatusEnum.enumValues, "Payment status"),
  }),
});

const createAdminOrderSchema = z.object({
  body: z
    .object({
      userId: preprocessNullString(requiredUUID("User").optional()),
      addressId: preprocessNullString(requiredUUID("Address").optional()),
      customerName: preprocessNullString(
        requiredString("Customer name").max(255, { message: "Customer name cannot exceed 255 characters" }).optional(),
      ),
      customerEmail: preprocessNullString(
        requiredEmail("Customer email")
          .max(255, { message: "Customer email cannot exceed 255 characters" })
          .optional(),
      ),
      customerPhone: preprocessNullString(phoneSchema.optional()),
      customerNote: preprocessNullString(
        requiredString("Order note")
          .max(1000, { message: "Order note cannot exceed 1000 characters" })
          .optional(),
      ),
      shippingAddress: preprocessNullString(
        requiredString("Shipping address").max(1000, { message: "Shipping address cannot exceed 1000 characters" }).optional(),
      ),
      shippingZone: enumString(shippingZones, "Shipping zone").optional(),
      deliveryCharge: requiredNumber("Delivery charge")
        .min(0, { message: "Delivery charge cannot be negative" })
        .optional(),
      couponCode: preprocessNullString(
        requiredString("Coupon code").max(50, { message: "Coupon code cannot exceed 50 characters" }).optional()
          .transform((v) => v?.trim().toUpperCase()),
      ),
      paymentMethod: enumString(paymentMethodEnum.enumValues, "Payment method"),
      paymentStatus: enumString(
        paymentStatusEnum.enumValues,
        "Payment status",
      ).optional(),
      orderStatus: enumString(
        ["pending", "confirmed", "processing"] as const,
        "Order status",
      )
        .optional()
        .default("pending"),
      manualTrxId: preprocessNullString(
        requiredString("Transaction ID").max(100, { message: "Transaction ID cannot exceed 100 characters" }).optional(),
      ),
      manualSenderNumber: preprocessNullString(phoneSchema.optional()),
      items: z
        .array(orderItemInputSchema)
        .min(1, { message: "At least one item is required" })
        .max(50, { message: "Cannot exceed 50 distinct items in one order" }),
    })
    .refine(
      (data) => {
        if (data.addressId && !data.userId) {
          return false;
        }
        return true;
      },
      {
        message: "userId is required when addressId is provided",
        path: ["addressId"],
      },
    )
    .refine(
      (data) => {
        if (
          manualPaymentMethods.includes(
            data.paymentMethod as (typeof manualPaymentMethods)[number],
          )
        ) {
          return Boolean(
            data.manualTrxId?.trim() && data.manualSenderNumber?.trim(),
          );
        }
        return true;
      },
      {
        message:
          "Transaction ID and sender number are required for manual payment methods",
        path: ["manualTrxId"],
      },
    ),
});

export const orderValidations = {
  createOrderSchema,
  createAdminOrderSchema,
  orderIdParamsSchema,
  trackOrderSchema,
  getMyOrdersSchema,
  getAllOrdersAdminSchema,
  updateOrderStatusSchema,
  updatePaymentStatusSchema,
};

export type TCreateOrderPayload = z.infer<
  typeof createOrderSchema.shape.body
>;
export type TCreateAdminOrderPayload = z.infer<
  typeof createAdminOrderSchema.shape.body
>;
export type TGetMyOrdersQuery = z.infer<typeof getMyOrdersSchema.shape.query>;
export type TGetAllOrdersAdminQuery = z.infer<
  typeof getAllOrdersAdminSchema.shape.query
>;
export type TUpdateOrderStatusPayload = z.infer<
  typeof updateOrderStatusSchema.shape.body
>;
export type TUpdatePaymentStatusPayload = z.infer<
  typeof updatePaymentStatusSchema.shape.body
>;
