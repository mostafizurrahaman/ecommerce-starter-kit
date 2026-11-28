import {
  index,
  numeric,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { coupons } from "./coupons";
import { users } from "./users";
import { orders } from "./orders";

export const couponUsages = pgTable(
  "coupon_usages",
  {
    id: uuid("code_usages_id").defaultRandom().primaryKey(),
    couponId: uuid("coupon_id")
      .notNull()
      .references(() => coupons.id, {
        onDelete: "cascade",
      }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, {
        onDelete: "cascade",
      }),
    guestPhone: varchar("guest_phone", { length: 20 }),
    discountAmount: numeric("discount_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),
    usedAt: timestamp("used_at", {
      withTimezone: true,
      mode: "date",
    })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("coupon_usages_coupon_id_idx").on(table.couponId),
    index("coupon_usages_user_id_idx").on(table.userId),
    index("coupon_usages_guest_phone_idx").on(table.guestPhone),
    index("coupon_usages_order_id_idx").on(table.orderId),
  ],
);
