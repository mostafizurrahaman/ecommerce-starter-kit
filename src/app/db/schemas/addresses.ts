import { pgTable, uuid, varchar } from "drizzle-orm/pg-core";
import { users } from "./users";

export const addresses = pgTable("addresses", {
  id: uuid("address_id").defaultRandom().primaryKey(),

  userId: uuid("user_id").references(() => users.id, {
    onDelete: "cascade",
  }),

  phoneNumber: varchar("phone_number"),

  addressLine1: varchar("address_line_1", {
    length: 500,
  }).notNull(),

  addressLine2: varchar("address_line_2", { length: 500 }),

  postalCode: varchar("postal_code", { length: 4 }).notNull(),

  city: varchar("city", { length: 50 }).notNull(),

  state: varchar("state", { length: 50 }).notNull(),

  country: varchar("country", { length: 50 }).default("bangladesh").notNull(),
});
