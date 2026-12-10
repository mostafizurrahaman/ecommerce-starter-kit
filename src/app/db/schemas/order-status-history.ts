import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { orderStatusEnum, orders } from "./orders";
import { users } from "./users";

/** One row per order status change (including the initial status when the order is placed). */
export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid("history_id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    // null for the first entry (order creation)
    fromStatus: orderStatusEnum("from_status"),
    toStatus: orderStatusEnum("to_status").notNull(),
    note: text("note"),
    // null when the change was made by the system or a guest
    changedBy: uuid("changed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("order_status_history_order_id_idx").on(table.orderId)],
);
