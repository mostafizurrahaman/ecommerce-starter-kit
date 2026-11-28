import { varchar } from "drizzle-orm/pg-core";

export const meta_fields = {
  metaTitle: varchar("meta_title", { length: 100 }),
  metaDescription: varchar("meta_description", { length: 180 }),
  ogImageUrl: varchar("og_image_url", { length: 255 }),
};
