import {
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { users } from "./users";
import { coupons } from "./coupons";
import { timestamps } from "./timestamps";
import { addresses } from "./addresses";

// 1. Order Status:
export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
]);

// 2. Payment Status.
export const paymentMethodEnum = pgEnum("payment_method", [
  "cod",
  "bkash_manual",
  "nagad_manual",
  "rocket_manual",
  "bank_transfer",
]);

// 3. Payment Status.
export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "pending_verification",
  "paid",
  "failed",
  "refunded",
]);

export const orders = pgTable("orders", {
  id: uuid("order_id").defaultRandom().primaryKey(),
  orderNumber: varchar("order_number").unique().notNull(),
  userId: uuid("user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  couponId: uuid("coupon_id").references(() => coupons.id, {
    onDelete: "set null",
  }),
  addressId: uuid("address_id").references(() => addresses.id, {
    onDelete: "set null",
  }),
  customerName: varchar("customer_name", { length: 255 }),
  customerEmail: varchar("customer_email", { length: 255 }),
  customerPhone: varchar("customer_phone", { length: 20 }),
  shippingAddress: text("shipping_address").notNull(),
  subtotal: numeric("subtotal", {
    precision: 12,
    scale: 2,
  }).notNull(),
  discountAmount: numeric("discount_amount", {
    precision: 12,
    scale: 2,
  })
    .notNull()
    .default("0"),
  deliveryCharge: numeric("delivery_charge", {
    precision: 12,
    scale: 2,
  })
    .notNull()
    .default("0"),
  totalAmount: numeric("total_amount", {
    precision: 12,
    scale: 2,
  }).notNull(),
  orderStatus: orderStatusEnum("order_status").default("pending").notNull(),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  paymentStatus: paymentStatusEnum("payment_status")
    .default("unpaid")
    .notNull(),
  manualTrxId: varchar("manual_trx_id", { length: 100 }),
  manualSenderNumber: varchar("manual_sender_number", { length: 20 }),
  // Optional note from the customer (delivery instructions, gift message, ...)
  customerNote: text("customer_note"),
  paidAt: timestamp("paid_at", { withTimezone: true, mode: "date" }),
  ...timestamps,
});
