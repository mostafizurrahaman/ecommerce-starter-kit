import {
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export const visitorActivities = pgTable(
  "visitor_activities",
  {
    id: uuid("visitor_activity_id").defaultRandom().primaryKey(),
    visitorKey: varchar("visitor_key", { length: 128 }).notNull(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    bucketHour: timestamp("bucket_hour", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    hitCount: integer("hit_count").default(1).notNull(),
    lastSeenAt: timestamp("last_seen_at", {
      withTimezone: true,
      mode: "date",
    })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("visitor_key_bucket_hour_idx").on(
      table.visitorKey,
      table.bucketHour,
    ),
    index("visitor_last_seen_idx").on(table.lastSeenAt),
    index("visitor_bucket_hour_idx").on(table.bucketHour),
  ],
);
