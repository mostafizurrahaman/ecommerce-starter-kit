import {
  boolean,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { meta_fields } from "./meta_fields";
import { timestamps } from "./timestamps";

export const brandStatusEnum = pgEnum("brand_status", ["active", "inactive"]);

export const brands = pgTable(
  "brands",
  {
    id: uuid("brand_id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }).unique().notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
    imageAltText: varchar("image_alt_text", { length: 120 }),
    isFeatured: boolean("is_featured").notNull().default(false),
    displayOrder: smallint("display_order").notNull().default(0),
    status: brandStatusEnum("status").default("active").notNull(),
    ...meta_fields,
    ...timestamps,
  },
  (table) => [
    index("brand_status_index").on(table.status),
    index("brand_is_featured").on(table.isFeatured),
  ],
);

export type TBrandStatusType = (typeof brandStatusEnum.enumValues)[number];
