// Category Schema:
export const categorySortableFields = [
  "displayOrder",
  "status",
  "updatedAt",
  "createdAt",
  "isFeatured",
  "depth",
];
export const categoryDefaultSortableField = "createdAt";
export const categorySearchableFields = ["title", "slug", "description"];
export const CategoryView = {
  FLAT: "flat",
  TREE: "tree",
} as const;

// Brand Constant:
export const brandSortableFields = [
  "displayOrder",
  "status",
  "createdAt",
  "updatedAt",
  "isFeatured",
];

