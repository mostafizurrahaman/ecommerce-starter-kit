import {
  index,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export const otpEnum = pgEnum("otp_type", ["signup", "reset-password"]);

export const otps = pgTable(
  "otps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .unique()
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
      }),
    type: otpEnum("type").notNull(),
    otpHash: varchar("otp_hash", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "date",
    })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => {
    return [index("otp_user_index").on(table.userId)];
  },
);

export type TOtpInsertType = typeof otps.$inferInsert;
export type TOtpGetType = typeof otps.$inferSelect;
export type TOtpType = (typeof otpEnum.enumValues)[number];
