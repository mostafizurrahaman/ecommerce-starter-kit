import { index, numeric, pgTable, uuid, varchar } from "drizzle-orm/pg-core";
import { users } from "./users";
import { timestamps } from "./timestamps";
import { coupons } from "./coupons";

export const carts = pgTable(
  "carts",
  {
    id: uuid("cart_id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    sessionToken: varchar("session_token", { length: 255 }),
    couponId: uuid("coupon_id").references(() => coupons.id, {
      onDelete: "set null",
    }),
    discountAmount: numeric("discount_amount", {
      precision: 12,
      scale: 2,
    })
      .notNull()
      .default("0"),
    ...timestamps,
  },
  (table) => [
    index("cart_user_idx").on(table.userId),
    index("cart_session_token_idx").on(table.sessionToken),
  ],
);
