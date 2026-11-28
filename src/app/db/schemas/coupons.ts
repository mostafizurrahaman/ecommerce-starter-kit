import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "./timestamps";

export const discountTypeEnum = pgEnum("discount_type", [
  "FIXED_AMOUNT",
  "PERCENTAGE",
]);

export const coupons = pgTable(
  "coupons",
  {
    id: uuid("coupon_id").defaultRandom().primaryKey(),

    code: varchar("code", { length: 50 }).unique().notNull(),
    discountValue: numeric("discount_value", {
      precision: 12,
      scale: 2,
    }).notNull(),

    discountType: discountTypeEnum("discount_type").notNull(),

    maxDiscountAmount: numeric("max_discount_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),

    minOrderAmount: numeric("min_order_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),

    startsAt: timestamp("starts_at", {
      withTimezone: true,
      mode: "date",
    }),
    expiresAt: timestamp("expires_at", {
      withTimezone: true,
      mode: "date",
    }),
    usageLimit: integer("usage_limit").notNull().default(0),

    usedCount: integer("used_count").notNull().default(0),

    perUserLimit: integer("per_user_limit").notNull().default(0),

    isActive: boolean("is_active").notNull().default(true),

    ...timestamps,
  },
  (table) => [
    index("coupons_code_idx").on(table.code),
    index("coupons_starts_at_expires_at").on(table.startsAt, table.expiresAt),

    index("coupons_is_active").on(table.isActive),
  ],
);
